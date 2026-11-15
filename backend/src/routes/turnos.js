
const express = require("express");
const router = express.Router();
const conexion = require("../config/db");
const jwt = require("jsonwebtoken");

// VERIFICAR TOKEN
function verificarToken(req, res, next) {
  const encabezado = req.headers.authorization;

  if (!encabezado || !encabezado.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "No estás autenticado. Iniciá sesión nuevamente.",
    });
  }

  const token = encabezado.split(" ")[1];

  try {
    if (!process.env.JWT_SECRET) {
      console.error("Falta configurar JWT_SECRET en el archivo .env");

      return res.status(500).json({
        error: "Error de configuración del servidor.",
      });
    }

    req.usuario = jwt.verify(token, process.env.JWT_SECRET);

    if (!req.usuario.id) {
      return res.status(401).json({
        error: "El token no contiene un usuario válido.",
      });
    }

    next();
  } catch (error) {
    return res.status(401).json({
      error: "Token inválido o vencido. Iniciá sesión nuevamente.",
    });
  }
}

// OBTENER TURNOS
router.get("/", (req, res) => {
  conexion.query(
    `SELECT id, nombre, servicio, fecha, horario, estado,
            precio_original, descuento_porcentaje, precio_final
     FROM turnos
     ORDER BY fecha, horario`,
    (error, resultados) => {
      if (error) {
        console.error("Error al obtener turnos:", error);

        return res.status(500).json({
          error: "No se pudieron obtener los turnos.",
        });
      }

      res.json(resultados);
    }
  );
});


// OBTENER HORARIOS DE ATENCIÓN (CONSULTA PÚBLICA)
router.get("/horarios-atencion", (req, res) => {
  conexion.query(
    `SELECT dia_semana, hora_apertura, hora_cierre, activo
     FROM horarios_atencion`,
    (error, resultados) => {
      if (error) {
        console.error("Error al consultar horarios:", error);

        return res.status(500).json({
          error: "No se pudieron consultar los horarios.",
        });
      }

      res.json(resultados);
    }
  );
});


// CREAR TURNO
router.post("/", verificarToken, (req, res) => {
  const { servicio, fecha, horario } = req.body;
  const usuario_id = req.usuario.id;

  if (
    typeof servicio !== "string" ||
    !servicio.trim() ||
    typeof fecha !== "string" ||
    typeof horario !== "string"
  ) {
    return res.status(400).json({
      error: "Faltan datos para crear el turno.",
    });
  }

  // VALIDAR FORMATO DE FECHA Y HORARIO
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
    !/^\d{2}:\d{2}$/.test(horario)
  ) {
    return res.status(400).json({
      error: "La fecha o el horario no tienen un formato válido.",
    });
  }

  const [anio, mes, dia] = fecha.split("-").map(Number);
  const fechaValidada = new Date(anio, mes - 1, dia);

  if (
    fechaValidada.getFullYear() !== anio ||
    fechaValidada.getMonth() !== mes - 1 ||
    fechaValidada.getDate() !== dia
  ) {
    return res.status(400).json({
      error: "La fecha seleccionada no es válida.",
    });
  }

  const [hora, minutos] = horario.split(":").map(Number);

  if (hora > 23 || minutos > 59) {
    return res.status(400).json({
      error: "El horario seleccionado no es válido.",
    });
  }

  const diasSemana = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];

  const diaSemana = diasSemana[fechaValidada.getDay()];

  // VERIFICAR HORARIO DE ATENCIÓN
  conexion.query(
    `SELECT dia_semana, hora_apertura, hora_cierre, activo
     FROM horarios_atencion
     WHERE dia_semana = ?`,
    [diaSemana],
    (error, horarios) => {
      if (error) {
        console.error("Error al consultar horarios:", error);

        return res.status(500).json({
          error: "No se pudieron verificar los horarios de atención.",
        });
      }

      if (horarios.length === 0) {
        return res.status(400).json({
          error: "El dueño todavía no configuró los horarios de atención.",
        });
      }

      const horarioDia = horarios[0];

      if (!Boolean(horarioDia.activo)) {
        return res.status(400).json({
          error: `La barbería permanece cerrada los días ${diaSemana}.`,
        });
      }

      const apertura = String(horarioDia.hora_apertura).slice(0, 5);
      const cierre = String(horarioDia.hora_cierre).slice(0, 5);

      if (horario < apertura || horario >= cierre) {
        return res.status(400).json({
          error: `Ese día la atención es de ${apertura} a ${cierre}. Elegí un horario dentro de ese rango.`,
        });
      }

      // SI EL HORARIO ES VÁLIDO, CONTINUAR CON LA RESERVA
      conexion.beginTransaction((error) => {
        if (error) {
          console.error("Error al iniciar transacción:", error);

          return res.status(500).json({
            error: "No se pudo iniciar la reserva.",
          });
        }

        const cancelar = (mensaje, codigo = 500) => {
          return conexion.rollback(() => {
            res.status(codigo).json({ error: mensaje });
          });
        };

        // BUSCAR USUARIO
        conexion.query(
          "SELECT nombre, apellido FROM usuarios WHERE id = ?",
          [usuario_id],
          (error, usuarios) => {
            if (error) {
              console.error(error);
              return cancelar("No se pudo verificar el usuario.");
            }

            if (usuarios.length === 0) {
              return cancelar("El usuario no existe.", 401);
            }

            const nombreCompleto =
              `${usuarios[0].nombre} ${usuarios[0].apellido}`;

            // BUSCAR PRECIO DEL SERVICIO
            conexion.query(
              "SELECT nombre, precio FROM servicios WHERE nombre = ?",
              [servicio.trim()],
              (error, servicios) => {
                if (error) {
                  console.error(error);
                  return cancelar("No se pudo consultar el servicio.");
                }

                if (servicios.length === 0) {
                  return cancelar("El servicio seleccionado no existe.", 400);
                }

                const nombreServicio = servicios[0].nombre;
                const precioOriginal = Number(servicios[0].precio);

                // BUSCAR UN DESCUENTO DISPONIBLE
                conexion.query(
                  `SELECT id, descuento_porcentaje
                   FROM canjes
                   WHERE usuario_id = ? AND estado = 'Disponible'
                   ORDER BY fecha_canje ASC
                   LIMIT 1
                   FOR UPDATE`,
                  [usuario_id],
                  (error, canjes) => {
                    if (error) {
                      console.error(error);
                      return cancelar("No se pudo consultar el descuento.");
                    }

                    let canjeId = null;
                    let descuento = 0;

                    if (canjes.length > 0) {
                      canjeId = canjes[0].id;
                      descuento = Number(canjes[0].descuento_porcentaje);
                    }

                    // CALCULAR PRECIO FINAL
                    const precioFinal = Number(
                      (precioOriginal * (100 - descuento) / 100).toFixed(2)
                    );

                    // GUARDAR TURNO
                    const sql = `
                      INSERT INTO turnos
                      (nombre, servicio, fecha, horario, usuario_id,
                       precio_original, descuento_porcentaje, precio_final)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `;

                    conexion.query(
                      sql,
                      [
                        nombreCompleto,
                        nombreServicio,
                        fecha,
                        horario,
                        usuario_id,
                        precioOriginal,
                        descuento,
                        precioFinal,
                      ],
                      (error, resultado) => {
                        if (error) {
                          console.error("Error al guardar turno:", error);

                          if (error.code === "ER_DUP_ENTRY") {
                            return cancelar("Ese horario ya está ocupado.", 409);
                          }

                          return cancelar("No se pudo guardar el turno.");
                        }

                        // CONFIRMAR RESERVA
                        const responder = () => {
                          conexion.commit((error) => {
                            if (error) {
                              console.error("Error al confirmar reserva:", error);
                              return cancelar("No se pudo confirmar la reserva.");
                            }

                            res.status(201).json({
                              mensaje: "Turno guardado correctamente.",
                              id: resultado.insertId,
                              nombre: nombreCompleto,
                              servicio: nombreServicio,
                              fecha,
                              horario,
                              usuario_id,
                              precio_original: precioOriginal,
                              descuento_porcentaje: descuento,
                              precio_final: precioFinal,
                            });
                          });
                        };

                        // MARCAR DESCUENTO COMO APLICADO
                        if (canjeId) {
                          conexion.query(
                            `UPDATE canjes
                             SET estado = 'Aplicado'
                             WHERE id = ? AND estado = 'Disponible'`,
                            [canjeId],
                            (error, actualizacion) => {
                              if (error) {
                                console.error(error);
                                return cancelar("No se pudo aplicar el descuento.");
                              }

                              if (actualizacion.affectedRows === 0) {
                                return cancelar(
                                  "El descuento ya no está disponible.",
                                  409
                                );
                              }

                              responder();
                            }
                          );
                        } else {
                          responder();
                        }
                      }
                    );
                  }
                );
              }
            );
          }
        );
      });
    }
  );
});

module.exports = router;
