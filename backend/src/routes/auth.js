
const express = require("express");
const router = express.Router();
const conexion = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// REGISTRO
router.post("/registro", async (req, res) => {
  const { nombre, apellido, email, password } = req.body;

  if (!nombre || !apellido || !email || !password) {
    return res.status(400).json({
      error: "Completá todos los campos.",
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: "La contraseña debe tener al menos 6 caracteres.",
    });
  }

  try {
    const correo = email.trim().toLowerCase();

    conexion.query(
      "SELECT id FROM usuarios WHERE email = ?",
      [correo],
      async (error, resultados) => {
        if (error) {
          return res.status(500).json({
            error: "Error al verificar el usuario.",
          });
        }

        if (resultados.length > 0) {
          return res.status(409).json({
            error: "Ese email ya está registrado.",
          });
        }

        try {
          const passwordHash = await bcrypt.hash(password, 10);

          conexion.query(
            `INSERT INTO usuarios (nombre, apellido, email, password)
             VALUES (?, ?, ?, ?)`,
            [nombre.trim(), apellido.trim(), correo, passwordHash],
            (error, resultado) => {
              if (error) {
                return res.status(500).json({
                  error: "No se pudo crear la cuenta.",
                });
              }

              res.status(201).json({
                mensaje: "Cuenta creada correctamente.",
                id: resultado.insertId,
              });
            }
          );
        } catch (error) {
          res.status(500).json({
            error: "Error al crear la cuenta.",
          });
        }
      }
    );
  } catch (error) {
    res.status(500).json({
      error: "Error en el registro.",
    });
  }
});

// INICIO DE SESIÓN
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      error: "Ingresá tu email y contraseña.",
    });
  }

  const correo = email.trim().toLowerCase();

  conexion.query(
    "SELECT * FROM usuarios WHERE email = ?",
    [correo],
    async (error, resultados) => {
      if (error) {
        return res.status(500).json({
          error: "Error al buscar la cuenta.",
        });
      }

      if (resultados.length === 0) {
        return res.status(401).json({
          error: "El email o la contraseña son incorrectos.",
        });
      }

      try {
        const usuario = resultados[0];

        const coincide = await bcrypt.compare(
          password,
          usuario.password
        );

        if (!coincide) {
          return res.status(401).json({
            error: "El email o la contraseña son incorrectos.",
          });
        }

        // GENERAR TOKEN JWT
        const token = jwt.sign(
          {
            id: usuario.id,
            email: usuario.email,
          },
          process.env.JWT_SECRET,
          {
            expiresIn: "2h",
          }
        );

        res.json({
          mensaje: "Inicio de sesión correcto.",
          token,
          usuario: {
            id: usuario.id,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            email: usuario.email,
          },
        });
      } catch (error) {
        console.error("Error al iniciar sesión:", error);

        res.status(500).json({
          error: "No se pudo iniciar sesión.",
        });
      }
    }
  );
});

// VERIFICAR SESIÓN DEL CLIENTE
function verificarCliente(req, res, next) {
  const encabezado = req.headers.authorization;

  if (!encabezado || !encabezado.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "No estás autorizado. Iniciá sesión.",
    });
  }

  const token = encabezado.split(" ")[1];

  try {
    const usuario = jwt.verify(token, process.env.JWT_SECRET);

    req.usuario = usuario;
    next();
  } catch (error) {
    return res.status(401).json({
      error: "Token inválido o vencido.",
    });
  }
}

// OBTENER PUNTOS DEL CLIENTE
router.get("/mis-puntos", verificarCliente, (req, res) => {
  conexion.query(
    "SELECT puntos FROM usuarios WHERE id = ?",
    [req.usuario.id],
    (error, resultados) => {
      if (error) {
        console.error("Error al obtener puntos:", error);

        return res.status(500).json({
          error: "No se pudieron obtener los puntos.",
        });
      }

      if (resultados.length === 0) {
        return res.status(404).json({
          error: "No se encontró el cliente.",
        });
      }

      res.json({
        puntos: resultados[0].puntos,
      });
    }
  );
});


// CANJEAR PUNTOS DEL CLIENTE
// CANJEAR PUNTOS DEL CLIENTE
router.post("/canjear-puntos", verificarCliente, (req, res) => {
  const costo = Number(req.body.costo);

  const recompensas = {
    100: 15,
    400: 50,
    800: 100,
  };

  if (!recompensas[costo]) {
    return res.status(400).json({
      error: "La recompensa seleccionada no es válida.",
    });
  }

  const descuento = recompensas[costo];

  conexion.beginTransaction((error) => {
    if (error) {
      return res.status(500).json({
        error: "No se pudo iniciar el canje.",
      });
    }

    conexion.query(
      `UPDATE usuarios
       SET puntos = puntos - ?
       WHERE id = ? AND puntos >= ?`,
      [costo, req.usuario.id, costo],
      (error, resultado) => {
        if (error || resultado.affectedRows === 0) {
          return conexion.rollback(() => {
            res.status(error ? 500 : 400).json({
              error: error
                ? "No se pudo realizar el canje."
                : "No tenés suficientes puntos.",
            });
          });
        }

        conexion.query(
          `INSERT INTO canjes
           (usuario_id, puntos_utilizados, descuento_porcentaje)
           VALUES (?, ?, ?)`,
          [req.usuario.id, costo, descuento],
          (error) => {
            if (error) {
              return conexion.rollback(() => {
                res.status(500).json({
                  error: "No se pudo guardar la recompensa.",
                });
              });
            }

            conexion.query(
              "SELECT puntos FROM usuarios WHERE id = ?",
              [req.usuario.id],
              (error, resultados) => {
                if (error) {
                  return conexion.rollback(() => {
                    res.status(500).json({
                      error: "No se pudo consultar el saldo.",
                    });
                  });
                }

                conexion.commit((error) => {
                  if (error) {
                    return conexion.rollback(() => {
                      res.status(500).json({
                        error: "No se pudo confirmar el canje.",
                      });
                    });
                  }

                  res.json({
                    mensaje: "¡Canje realizado correctamente!",
                    puntos: resultados[0].puntos,
                    descuento,
                  });
                });
              }
            );
          }
        );
      }
    );
  });
});

// CONSULTAR RECOMPENSAS DISPONIBLES
router.get("/mis-canjes", verificarCliente, (req, res) => {
  conexion.query(
    `SELECT id, puntos_utilizados, descuento_porcentaje, estado, fecha_canje
     FROM canjes
     WHERE usuario_id = ? AND estado = 'Disponible'
     ORDER BY fecha_canje DESC`,
    [req.usuario.id],
    (error, resultados) => {
      if (error) {
        console.error("Error al consultar canjes:", error);

        return res.status(500).json({
          error: "No se pudieron consultar las recompensas.",
        });
      }

      res.json(resultados);
    }
  );
});

module.exports = router;
