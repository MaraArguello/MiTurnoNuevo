
const express = require("express");
const router = express.Router();
const conexion = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");



// VERIFICAR QUE EL USUARIO SEA DUEÑO
function verificarDueno(req, res, next) {
  const encabezado = req.headers.authorization;

  if (!encabezado || !encabezado.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "No estás autorizado. Iniciá sesión.",
    });
  }

  const token = encabezado.split(" ")[1];

  try {
    const usuario = jwt.verify(token, process.env.JWT_SECRET);

    if (usuario.rol !== "dueno") {
      return res.status(403).json({
        error: "No tenés permisos para acceder.",
      });
    }

    req.usuario = usuario;
    next();

  } catch (error) {
    return res.status(401).json({
      error: "Token inválido o vencido.",
    });
  }
}

// INICIO DE SESIÓN DEL DUEÑO
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      error: "Ingresá tu email y contraseña.",
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      error: "Error de configuración del servidor.",
    });
  }

  const correo = email.trim().toLowerCase();

  conexion.query(
    "SELECT * FROM duenos WHERE email = ?",
    [correo],
    async (error, resultados) => {
      if (error) {
        console.error("Error al buscar dueño:", error);

        return res.status(500).json({
          error: "Error al buscar la cuenta del dueño.",
        });
      }

      if (resultados.length === 0) {
        return res.status(401).json({
          error: "Email o contraseña incorrectos.",
        });
      }

      try {
        const dueno = resultados[0];

        const coincide = await bcrypt.compare(
          password,
          dueno.password
        );

        if (!coincide) {
          return res.status(401).json({
            error: "Email o contraseña incorrectos.",
          });
        }

        const token = jwt.sign(
          {
            id: dueno.id,
            email: dueno.email,
            rol: "dueno",
          },
          process.env.JWT_SECRET,
          { expiresIn: "2h" }
        );

        res.json({
          mensaje: "Inicio de sesión del dueño correcto.",
          token,
          dueno: {
            id: dueno.id,
            nombre: dueno.nombre,
            email: dueno.email,
            rol: "dueno",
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

// VERIFICAR SESIÓN DEL DUEÑO
router.get("/verificar", verificarDueno, (req, res) => {
  res.json({
    autorizado: true,
    rol: req.usuario.rol,
  });
});



// OBTENER TURNOS PARA EL PANEL DEL DUEÑO
router.get("/turnos", verificarDueno, (req, res) => {
  const sql = `
    SELECT
      id,
      nombre,
      servicio,
      fecha,
      horario,
      estado,
      precio_original,
      descuento_porcentaje,
      precio_final
    FROM turnos
    ORDER BY fecha ASC, horario ASC
  `;

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al obtener turnos:", error);

      return res.status(500).json({
        error: "No se pudieron obtener los turnos.",
      });
    }

    res.json(resultados);
  });
});
// CAMBIAR ESTADO DE UN TURNO
router.patch("/turnos/:id/estado", verificarDueno, (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;

  if (!["Completado", "Cancelado"].includes(estado)) {
    return res.status(400).json({
      error: "Estado no válido.",
    });
  }

  conexion.beginTransaction((error) => {
    if (error) {
      return res.status(500).json({
        error: "No se pudo iniciar la operación.",
      });
    }

    conexion.query(
      "SELECT usuario_id, estado FROM turnos WHERE id = ? FOR UPDATE",
      [id],
      (error, resultados) => {
        if (error || resultados.length === 0) {
          return conexion.rollback(() => {
            res.status(error ? 500 : 404).json({
              error: error ? "Error al buscar el turno." : "Turno no encontrado.",
            });
          });
        }

        const turno = resultados[0];

        if (turno.estado !== "Pendiente") {
          return conexion.rollback(() => {
            res.status(400).json({
              error: "Este turno ya fue procesado.",
            });
          });
        }

        conexion.query(
          "UPDATE turnos SET estado = ? WHERE id = ?",
          [estado, id],
          (error) => {
            if (error) {
              return conexion.rollback(() => {
                res.status(500).json({
                  error: "No se pudo actualizar el turno.",
                });
              });
            }

            const finalizar = () => {
              conexion.commit((error) => {
                if (error) {
                  return conexion.rollback(() => {
                    res.status(500).json({
                      error: "No se pudo guardar el cambio.",
                    });
                  });
                }

                res.json({
                  mensaje: "Estado del turno actualizado correctamente.",
                  estado,
                });
              });
            };

            if (estado === "Completado") {
  if (!turno.usuario_id) {
    return conexion.rollback(() => {
      res.status(400).json({
        error: "Este turno no tiene un cliente asociado.",
      });
    });
  }

  conexion.query(
    "UPDATE usuarios SET puntos = puntos + 50 WHERE id = ?",
    [turno.usuario_id],
    (error, resultado) => {
      if (error) {
        console.error("ERROR MYSQL AL SUMAR PUNTOS:", error);

        return conexion.rollback(() => {
          res.status(500).json({
            error: "Error de MySQL al sumar los puntos.",
          });
        });
      }

      if (resultado.affectedRows === 0) {
        return conexion.rollback(() => {
          res.status(404).json({
            error: "No se encontró el cliente del turno.",
          });
        });
      }

      finalizar();
    }
  );
} else {
  finalizar();
}
          }
        );
      }
    );
  });
});

// OBTENER CLIENTES REGISTRADOS
router.get("/clientes", verificarDueno, (req, res) => {
  const sql = `
    SELECT
      id,
      nombre,
      apellido,
      email,
      puntos,
      creado_en
    FROM usuarios
    ORDER BY creado_en DESC
  `;

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al obtener clientes:", error);

      return res.status(500).json({
        error: "No se pudieron obtener los clientes.",
      });
    }

    res.json(resultados);
  });
});

// OBTENER SERVICIOS
router.get("/servicios", verificarDueno, (req, res) => {
  const sql = "SELECT * FROM servicios ORDER BY id ASC";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al obtener servicios:", error);
      return res.status(500).json({
        error: "No se pudieron obtener los servicios.",
      });
    }

    res.json(resultados);
  });
});

// AGREGAR SERVICIO
router.post("/servicios", verificarDueno, (req, res) => {
  const { nombre, precio, descripcion } = req.body;

  if (!nombre || precio === undefined || precio === "" ||
      !Number.isFinite(Number(precio)) || Number(precio) < 0) {
    return res.status(400).json({
      error: "Ingresá un nombre y un precio válido.",
    });
  }

  const sql = `
    INSERT INTO servicios (nombre, precio, descripcion)
    VALUES (?, ?, ?)
  `;

  conexion.query(
    sql,
    [nombre.trim(), Number(precio), descripcion || null],
    (error, resultado) => {
      if (error) {
        console.error("Error al agregar servicio:", error);
        return res.status(500).json({
          error: "No se pudo agregar el servicio.",
        });
      }

      res.status(201).json({
        mensaje: "Servicio agregado correctamente.",
        id: resultado.insertId,
      });
    }
  );
});

// MODIFICAR SERVICIO
router.put("/servicios/:id", verificarDueno, (req, res) => {
  const { id } = req.params;
  const { nombre, precio, descripcion } = req.body;

  if (!nombre || precio === undefined || precio === "" ||
      !Number.isFinite(Number(precio)) || Number(precio) < 0) {
    return res.status(400).json({
      error: "Ingresá un nombre y un precio válido.",
    });
  }

  const sql = `
    UPDATE servicios
    SET nombre = ?, precio = ?, descripcion = ?
    WHERE id = ?
  `;

  conexion.query(
    sql,
    [nombre.trim(), Number(precio), descripcion || null, id],
    (error, resultado) => {
      if (error) {
        console.error("Error al modificar servicio:", error);
        return res.status(500).json({
          error: "No se pudo modificar el servicio.",
        });
      }

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          error: "Servicio no encontrado.",
        });
      }

      res.json({
        mensaje: "Servicio modificado correctamente.",
      });
    }
  );
});

// ELIMINAR SERVICIO
router.delete("/servicios/:id", verificarDueno, (req, res) => {
  const { id } = req.params;

  conexion.query(
    "DELETE FROM servicios WHERE id = ?",
    [id],
    (error, resultado) => {
      if (error) {
        console.error("Error al eliminar servicio:", error);
        return res.status(500).json({
          error: "No se pudo eliminar el servicio. Puede estar asociado a otros registros.",
        });
      }

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          error: "Servicio no encontrado.",
        });
      }

      res.json({
        mensaje: "Servicio eliminado correctamente.",
      });
    }
  );
});

// OBTENER DESCUENTOS DISPONIBLES
router.get("/descuentos", verificarDueno, (req, res) => {
  const sql = `
  SELECT
    id,
    nombre,
    servicio,
    fecha,
    horario,
    estado,
    precio_original,
    descuento_porcentaje,
    precio_final
  FROM turnos
  ORDER BY fecha ASC, horario ASC
`;

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al obtener descuentos:", error);

      return res.status(500).json({
        error: "No se pudieron obtener los descuentos."
      });
    }

    res.json(resultados);
  });
});

// APLICAR UN DESCUENTO
router.patch("/descuentos/:id/aplicar", verificarDueno, (req, res) => {
  const { id } = req.params;

  conexion.query(
    `UPDATE canjes
     SET estado = 'Aplicado'
     WHERE id = ? AND estado = 'Disponible'`,
    [id],
    (error, resultado) => {
      if (error) {
        console.error("Error al aplicar descuento:", error);

        return res.status(500).json({
          error: "No se pudo aplicar el descuento."
        });
      }

      if (resultado.affectedRows === 0) {
        return res.status(404).json({
          error: "El descuento no existe o ya fue aplicado."
        });
      }

      res.json({
        mensaje: "Descuento aplicado correctamente."
      });
    }
  );
});


// ======================================
// AGENDA: OBTENER HORARIOS DE ATENCIÓN
// ======================================

router.get("/agenda", verificarDueno, (req, res) => {
  const sql = `
    SELECT *
    FROM horarios_atencion
    ORDER BY FIELD(
      dia_semana,
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
      'Domingo'
    )
  `;

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al obtener horarios:", error);
      return res.status(500).json({
        error: "No se pudieron obtener los horarios."
      });
    }

    res.json(resultados);
  });
});


// ======================================
// AGENDA: GUARDAR HORARIOS DE ATENCIÓN
// ======================================

router.put("/agenda", verificarDueno, (req, res) => {
  const { horarios } = req.body;

  const diasValidos = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo"
  ];

  if (!Array.isArray(horarios) || horarios.length !== 7) {
    return res.status(400).json({
      error: "Debés enviar los horarios de los siete días."
    });
  }

  for (const horario of horarios) {
    if (
      !diasValidos.includes(horario.dia_semana) ||
      typeof horario.activo !== "boolean"
    ) {
      return res.status(400).json({
        error: "Los datos de los horarios no son válidos."
      });
    }

    if (horario.activo) {
      const formatoHora = /^([01]\d|2[0-3]):[0-5]\d$/;

      if (
        !formatoHora.test(horario.hora_apertura) ||
        !formatoHora.test(horario.hora_cierre) ||
        horario.hora_apertura >= horario.hora_cierre
      ) {
        return res.status(400).json({
          error: `Revisá los horarios del día ${horario.dia_semana}.`
        });
      }
    }
  }

  const valores = horarios.map((horario) => [
    horario.dia_semana,
    horario.hora_apertura,
    horario.hora_cierre,
    horario.activo
  ]);

  const sql = `
    INSERT INTO horarios_atencion
      (dia_semana, hora_apertura, hora_cierre, activo)
    VALUES ?
    ON DUPLICATE KEY UPDATE
      hora_apertura = VALUES(hora_apertura),
      hora_cierre = VALUES(hora_cierre),
      activo = VALUES(activo)
  `;

  conexion.query(sql, [valores], (error) => {
    if (error) {
      console.error("Error al guardar horarios:", error);
      return res.status(500).json({
        error: "No se pudieron guardar los horarios."
      });
    }

    res.json({
      mensaje: "Horarios guardados correctamente."
    });
  });
});


module.exports = router;
