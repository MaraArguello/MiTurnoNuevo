
import { useState, useEffect } from "react";
import "./PanelDueno.css";

const diasSemana = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

const horariosIniciales = diasSemana.map((dia) => ({
  dia_semana: dia,
  hora_apertura: "09:00",
  hora_cierre: "18:00",
  activo: dia !== "Domingo",
}));

function PanelDueno({ alCerrarSesion }) {
  const [seccion, setSeccion] = useState("Inicio");
  const [turnos, setTurnos] = useState([]);
  const [cargandoTurnos, setCargandoTurnos] = useState(true);
  const [errorTurnos, setErrorTurnos] = useState("");

  const [descuentos, setDescuentos] = useState([]);
  const [cargandoDescuentos, setCargandoDescuentos] = useState(false);
  const [errorDescuentos, setErrorDescuentos] = useState("");

  const [clientes, setClientes] = useState([]);
  const [cargandoClientes, setCargandoClientes] = useState(false);
  const [errorClientes, setErrorClientes] = useState("");

  const [servicios, setServicios] = useState([]);
  const [cargandoServicios, setCargandoServicios] = useState(false);
  const [errorServicios, setErrorServicios] = useState("");
  const [nombreServicio, setNombreServicio] = useState("");
  const [precioServicio, setPrecioServicio] = useState("");
  const [descripcionServicio, setDescripcionServicio] = useState("");
  const [guardandoServicio, setGuardandoServicio] = useState(false);

  const [servicioEditando, setServicioEditando] = useState(null);
  const [nombreEditado, setNombreEditado] = useState("");
  const [precioEditado, setPrecioEditado] = useState("");
  const [descripcionEditada, setDescripcionEditada] = useState("");

  // ESTADOS DE LA AGENDA
  const [horarios, setHorarios] = useState(horariosIniciales);
  const [cargandoAgenda, setCargandoAgenda] = useState(false);
  const [guardandoAgenda, setGuardandoAgenda] = useState(false);
  const [errorAgenda, setErrorAgenda] = useState("");
  const [mensajeAgenda, setMensajeAgenda] = useState("");

  // CARGAR AGENDA
  async function cargarAgenda() {
    const token = localStorage.getItem("tokenDueno");

    setCargandoAgenda(true);
    setErrorAgenda("");
    setMensajeAgenda("");

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/agenda",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los horarios."
        );
      }

      const horariosActualizados = horariosIniciales.map((horarioInicial) => {
        const horarioGuardado = resultado.find(
          (horario) => horario.dia_semana === horarioInicial.dia_semana
        );

        if (!horarioGuardado) return horarioInicial;

        return {
          ...horarioInicial,
          hora_apertura: String(horarioGuardado.hora_apertura).slice(0, 5),
          hora_cierre: String(horarioGuardado.hora_cierre).slice(0, 5),
          activo: Boolean(horarioGuardado.activo),
        };
      });

      setHorarios(horariosActualizados);
    } catch (error) {
      console.error("Error al cargar agenda:", error);
      setErrorAgenda(error.message);
    } finally {
      setCargandoAgenda(false);
    }
  }

  // MODIFICAR UN HORARIO
  function cambiarHorario(dia, campo, valor) {
    setHorarios((horariosAnteriores) =>
      horariosAnteriores.map((horario) =>
        horario.dia_semana === dia
          ? { ...horario, [campo]: valor }
          : horario
      )
    );

    setMensajeAgenda("");
    setErrorAgenda("");
  }

  // GUARDAR HORARIOS
  async function guardarAgenda(e) {
    e.preventDefault();

    const token = localStorage.getItem("tokenDueno");

    setGuardandoAgenda(true);
    setErrorAgenda("");
    setMensajeAgenda("");

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/agenda",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ horarios }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron guardar los horarios."
        );
      }

      setMensajeAgenda(resultado.mensaje);
    } catch (error) {
      console.error("Error al guardar agenda:", error);
      setErrorAgenda(error.message);
    } finally {
      setGuardandoAgenda(false);
    }
  }

  // CAMBIAR ESTADO DE UN TURNO
  async function cambiarEstado(id, estado) {
    const token = localStorage.getItem("tokenDueno");

    try {
      const respuesta = await fetch(
        `http://127.0.0.1:3001/api/duenos/turnos/${id}/estado`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ estado }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo actualizar el turno.");
      }

      setTurnos((turnosAnteriores) =>
        turnosAnteriores.map((turno) =>
          turno.id === id ? { ...turno, estado } : turno
        )
      );

      alert(resultado.mensaje);
    } catch (error) {
      console.error("Error al cambiar el estado:", error);
      alert(error.message);
    }
  }

  // CARGAR DESCUENTOS DISPONIBLES
  async function cargarDescuentos() {
    const token = localStorage.getItem("tokenDueno");

    setCargandoDescuentos(true);
    setErrorDescuentos("");

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/descuentos",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los descuentos."
        );
      }

      setDescuentos(resultado);
    } catch (error) {
      console.error("Error al cargar descuentos:", error);
      setErrorDescuentos(error.message);
    } finally {
      setCargandoDescuentos(false);
    }
  }

  // CARGAR CLIENTES
  async function cargarClientes() {
    const token = localStorage.getItem("tokenDueno");

    setCargandoClientes(true);
    setErrorClientes("");

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/clientes",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudieron cargar los clientes.");
      }

      setClientes(resultado);
    } catch (error) {
      console.error("Error al cargar clientes:", error);
      setErrorClientes(error.message);
    } finally {
      setCargandoClientes(false);
    }
  }

  // CARGAR SERVICIOS
  async function cargarServicios() {
    const token = localStorage.getItem("tokenDueno");

    setCargandoServicios(true);
    setErrorServicios("");

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/servicios",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudieron cargar los servicios.");
      }

      setServicios(resultado);
    } catch (error) {
      console.error("Error al cargar servicios:", error);
      setErrorServicios(error.message);
    } finally {
      setCargandoServicios(false);
    }
  }

  // AGREGAR SERVICIO
  async function agregarServicio(e) {
    e.preventDefault();

    const token = localStorage.getItem("tokenDueno");

    setGuardandoServicio(true);

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/servicios",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            nombre: nombreServicio,
            precio: precioServicio,
            descripcion: descripcionServicio,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo agregar el servicio.");
      }

      alert(resultado.mensaje);

      setNombreServicio("");
      setPrecioServicio("");
      setDescripcionServicio("");

      await cargarServicios();
    } catch (error) {
      alert(error.message);
    } finally {
      setGuardandoServicio(false);
    }
  }

  // EDITAR SERVICIO
  async function editarServicio(e) {
    e.preventDefault();

    const token = localStorage.getItem("tokenDueno");

    try {
      const respuesta = await fetch(
        `http://127.0.0.1:3001/api/duenos/servicios/${servicioEditando}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            nombre: nombreEditado,
            precio: precioEditado,
            descripcion: descripcionEditada,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo editar el servicio.");
      }

      alert(resultado.mensaje);

      setServicioEditando(null);
      await cargarServicios();
    } catch (error) {
      alert(error.message);
    }
  }

  // ELIMINAR SERVICIO
  async function eliminarServicio(id) {
    const confirmar = window.confirm(
      "¿Querés eliminar este servicio?"
    );

    if (!confirmar) return;

    const token = localStorage.getItem("tokenDueno");

    try {
      const respuesta = await fetch(
        `http://127.0.0.1:3001/api/duenos/servicios/${id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo eliminar el servicio."
        );
      }

      alert(resultado.mensaje);
      await cargarServicios();
    } catch (error) {
      alert(error.message);
    }
  }

  // APLICAR DESCUENTO
  async function aplicarDescuento(id) {
    const token = localStorage.getItem("tokenDueno");

    const confirmar = window.confirm(
      "¿Querés marcar este descuento como aplicado?"
    );

    if (!confirmar) return;

    try {
      const respuesta = await fetch(
        `http://127.0.0.1:3001/api/duenos/descuentos/${id}/aplicar`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo aplicar el descuento."
        );
      }

      alert(resultado.mensaje);

      await cargarDescuentos();
    } catch (error) {
      console.error("Error al aplicar descuento:", error);
      alert(error.message);
    }
  }

  // CARGAR DATOS AL ENTRAR AL PANEL
  useEffect(() => {
    async function cargarTurnos() {
      const token = localStorage.getItem("tokenDueno");

      if (!token) {
        setErrorTurnos("No hay una sesión de dueño activa.");
        setCargandoTurnos(false);
        return;
      }

      try {
        const respuesta = await fetch(
          "http://127.0.0.1:3001/api/duenos/turnos",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(
            resultado.error || "No se pudieron cargar los turnos."
          );
        }

        setTurnos(resultado);
      } catch (error) {
        console.error("Error al cargar turnos:", error);
        setErrorTurnos(error.message);
      } finally {
        setCargandoTurnos(false);
      }
    }

    cargarTurnos();
    cargarClientes();
    cargarServicios();
  }, []);

  // CARGAR DESCUENTOS AL ENTRAR A PUNTOS
  useEffect(() => {
    if (seccion === "Puntos") {
      cargarDescuentos();
    }
  }, [seccion]);

  // CARGAR CLIENTES AL ENTRAR A CLIENTES
  useEffect(() => {
    if (seccion === "Clientes") {
      cargarClientes();
    }
  }, [seccion]);

  // CARGAR SERVICIOS AL ENTRAR A SERVICIOS
  useEffect(() => {
    if (seccion === "Servicios") {
      cargarServicios();
    }
  }, [seccion]);

  // CARGAR AGENDA AL ENTRAR A AGENDA
  useEffect(() => {
    if (seccion === "Agenda") {
      cargarAgenda();
    }
  }, [seccion]);

  const opciones = [
    "Inicio",
    "Agenda",
    "Turnos",
    "Clientes",
    "Puntos",
    "Servicios",
    "Estadísticas",
  ];

  function mostrarContenido() {
    switch (seccion) {
      case "Inicio": {
        const fechaHoy = new Date();
        const hoy =
          fechaHoy.getFullYear() +
          "-" +
          String(fechaHoy.getMonth() + 1).padStart(2, "0") +
          "-" +
          String(fechaHoy.getDate()).padStart(2, "0");

        const turnosHoy = turnos.filter(
          (turno) => String(turno.fecha).slice(0, 10) === hoy
        );

        const turnosPendientes = turnos.filter(
          (turno) => turno.estado === "Pendiente"
        );

        const turnosCompletados = turnos.filter(
          (turno) => turno.estado === "Completado"
        );

        const puntosEntregados = clientes.reduce(
          (total, cliente) => total + Number(cliente.puntos || 0),
          0
        );

        return (
          <>
            <h1>Inicio</h1>
            <p>Bienvenido al panel de MiTurno.</p>

            <div className="resumen-tarjetas">
              <div className="resumen-card">
                <h3>Turnos de hoy</h3>
                <strong>
                  {cargandoTurnos ? "..." : turnosHoy.length}
                </strong>
              </div>

              <div className="resumen-card">
                <h3>Clientes</h3>
                <strong>
                  {cargandoClientes ? "..." : clientes.length}
                </strong>
              </div>

              <div className="resumen-card">
                <h3>Servicios</h3>
                <strong>
                  {cargandoServicios ? "..." : servicios.length}
                </strong>
              </div>

              <div className="resumen-card">
                <h3>Puntos entregados</h3>
                <strong>
                  {cargandoClientes ? "..." : puntosEntregados}
                </strong>
              </div>
            </div>

            <div className="resumen-tarjetas">
              <div className="resumen-card">
                <h3>Turnos pendientes</h3>
                <strong>
                  {cargandoTurnos ? "..." : turnosPendientes.length}
                </strong>
              </div>

              <div className="resumen-card">
                <h3>Turnos completados</h3>
                <strong>
                  {cargandoTurnos ? "..." : turnosCompletados.length}
                </strong>
              </div>
            </div>

            <div className="panel-bloque">
              <h2>Actividad reciente</h2>

              {cargandoTurnos ? (
                <p>Cargando actividad...</p>
              ) : errorTurnos ? (
                <p>{errorTurnos}</p>
              ) : turnos.length === 0 ? (
                <p>Todavía no hay actividad registrada.</p>
              ) : (
                <div className="tabla-contenedor">
                  <table>
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Servicio</th>
                        <th>Fecha</th>
                        <th>Estado</th>
                      </tr>
                    </thead>

                    <tbody>
                      {turnos.slice(0, 5).map((turno) => (
                        <tr key={turno.id}>
                          <td>{turno.nombre}</td>
                          <td>{turno.servicio}</td>
                          <td>{String(turno.fecha).slice(0, 10)}</td>
                          <td>{turno.estado}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );
      }

      case "Agenda":
        return (
          <>
            <h1>Agenda</h1>
            <p>Configurá los días y horarios de atención de tu barbería.</p>

            <div className="panel-bloque">
              <h2>Horarios de atención</h2>

              {cargandoAgenda ? (
                <p>Cargando horarios...</p>
              ) : errorAgenda ? (
                <p>{errorAgenda}</p>
              ) : (
                <form onSubmit={guardarAgenda}>
                  <div className="agenda-lista">
                    {horarios.map((horario) => (
                      <div
                        className="agenda-dia"
                        key={horario.dia_semana}
                      >
                        <div className="agenda-dia-nombre">
                          <label>
                            <input
                              type="checkbox"
                              checked={horario.activo}
                              onChange={(e) =>
                                cambiarHorario(
                                  horario.dia_semana,
                                  "activo",
                                  e.target.checked
                                )
                              }
                            />
                            <strong>{horario.dia_semana}</strong>
                          </label>
                        </div>

                        {horario.activo ? (
                          <div className="agenda-horarios">
                            <div>
                              <label>Desde</label>
                              <input
                                type="time"
                                value={horario.hora_apertura}
                                onChange={(e) =>
                                  cambiarHorario(
                                    horario.dia_semana,
                                    "hora_apertura",
                                    e.target.value
                                  )
                                }
                                required
                              />
                            </div>

                            <div>
                              <label>Hasta</label>
                              <input
                                type="time"
                                value={horario.hora_cierre}
                                onChange={(e) =>
                                  cambiarHorario(
                                    horario.dia_semana,
                                    "hora_cierre",
                                    e.target.value
                                  )
                                }
                                required
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="agenda-cerrado">
                            Cerrado
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {errorAgenda && (
                    <p className="agenda-error">{errorAgenda}</p>
                  )}

                  {mensajeAgenda && (
                    <p className="agenda-exito">{mensajeAgenda}</p>
                  )}

                  <button type="submit" disabled={guardandoAgenda}>
                    {guardandoAgenda ? "Guardando..." : "Guardar horarios"}
                  </button>
                </form>
              )}
            </div>
          </>
        );

      case "Turnos":
        return (
          <>
            <h1>Turnos</h1>
            <p>Consultá y administrá las reservas.</p>

            <div className="panel-bloque">
              <h2>Listado de turnos</h2>

              <div className="tabla-contenedor">
                <table>
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>Fecha</th>
                      <th>Horario</th>
                      <th>Servicio</th>
                      <th>Precio original</th>
                      <th>Descuento</th>
                      <th>Precio final</th>
                      <th>Estado</th>
                    </tr>
                  </thead>

                  <tbody>
                    {cargandoTurnos ? (
                      <tr>
                        <td colSpan="8">Cargando turnos...</td>
                      </tr>
                    ) : errorTurnos ? (
                      <tr>
                        <td colSpan="8">{errorTurnos}</td>
                      </tr>
                    ) : turnos.length === 0 ? (
                      <tr>
                        <td colSpan="8">
                          Todavía no hay turnos registrados.
                        </td>
                      </tr>
                    ) : (
                      turnos.map((turno) => (
                        <tr key={turno.id}>
                          <td>{turno.nombre}</td>
                          <td>{String(turno.fecha).slice(0, 10)}</td>
                          <td>{String(turno.horario).slice(0, 5)}</td>
                          <td>{turno.servicio}</td>

                          <td>
                            {turno.precio_original != null
                              ? `$${Number(turno.precio_original).toLocaleString("es-AR")}`
                              : "—"}
                          </td>

                          <td>
                            {turno.descuento_porcentaje ?? 0}%
                          </td>

                          <td>
                            {turno.precio_final != null
                              ? `$${Number(turno.precio_final).toLocaleString("es-AR")}`
                              : "—"}
                          </td>

                          <td>
                            {turno.estado === "Pendiente" ? (
                              <div className="acciones-turno">
                                <button
                                  onClick={() =>
                                    cambiarEstado(turno.id, "Completado")
                                  }
                                >
                                  Completar
                                </button>

                                <button
                                  onClick={() =>
                                    cambiarEstado(turno.id, "Cancelado")
                                  }
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              turno.estado
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        );

      case "Clientes":
        return (
          <>
            <h1>Clientes</h1>
            <p>Información de los clientes registrados.</p>

            <div className="panel-bloque">
              <h2>Lista de clientes</h2>

              {cargandoClientes ? (
                <p>Cargando clientes...</p>
              ) : errorClientes ? (
                <p>{errorClientes}</p>
              ) : clientes.length === 0 ? (
                <p>Todavía no hay clientes registrados.</p>
              ) : (
                <div className="tabla-contenedor">
                  <table>
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Apellido</th>
                        <th>Email</th>
                        <th>Puntos</th>
                        <th>Fecha de registro</th>
                      </tr>
                    </thead>

                    <tbody>
                      {clientes.map((cliente) => (
                        <tr key={cliente.id}>
                          <td>{cliente.nombre}</td>
                          <td>{cliente.apellido}</td>
                          <td>{cliente.email}</td>
                          <td>{cliente.puntos}</td>
                          <td>
                            {cliente.creado_en
                              ? new Date(cliente.creado_en).toLocaleDateString("es-AR")
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );

      case "Puntos": {
        const totalPuntos = clientes.reduce(
          (total, cliente) => total + Number(cliente.puntos || 0),
          0
        );

        return (
          <>
            <h1>Puntos</h1>
            <p>Administrá el sistema de fidelización de tus clientes.</p>

            <div className="resumen-tarjetas">
              <div className="resumen-card">
                <h3>Puntos acumulados</h3>
                <strong>
                  {cargandoClientes ? "..." : totalPuntos}
                </strong>
              </div>

              <div className="resumen-card">
                <h3>Clientes registrados</h3>
                <strong>
                  {cargandoClientes ? "..." : clientes.length}
                </strong>
              </div>

              <div className="resumen-card">
                <h3>Descuentos disponibles</h3>
                <strong>
                  {cargandoDescuentos ? "..." : descuentos.length}
                </strong>
              </div>
            </div>

            <div className="panel-bloque">
              <h2>Puntos de los clientes</h2>

              {cargandoClientes ? (
                <p>Cargando clientes...</p>
              ) : errorClientes ? (
                <p>{errorClientes}</p>
              ) : clientes.length === 0 ? (
                <p>Todavía no hay clientes registrados.</p>
              ) : (
                <div className="tabla-contenedor">
                  <table>
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Email</th>
                        <th>Puntos acumulados</th>
                      </tr>
                    </thead>

                    <tbody>
                      {clientes.map((cliente) => (
                        <tr key={cliente.id}>
                          <td>
                            {cliente.nombre} {cliente.apellido}
                          </td>
                          <td>{cliente.email}</td>
                          <td>
                            <strong>{Number(cliente.puntos || 0)}</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="panel-bloque">
              <h2>Descuentos disponibles</h2>

              {cargandoDescuentos ? (
                <p>Cargando descuentos...</p>
              ) : errorDescuentos ? (
                <p>{errorDescuentos}</p>
              ) : descuentos.length === 0 ? (
                <p>No hay descuentos disponibles actualmente.</p>
              ) : (
                <div className="tabla-contenedor">
                  <table>
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Email</th>
                        <th>Puntos utilizados</th>
                        <th>Descuento</th>
                        <th>Acción</th>
                      </tr>
                    </thead>

                    <tbody>
                      {descuentos.map((descuento) => (
                        <tr key={descuento.id}>
                          <td>{descuento.cliente}</td>
                          <td>{descuento.email}</td>
                          <td>{descuento.puntos_utilizados}</td>
                          <td>{descuento.descuento_porcentaje}%</td>
                          <td>
                            <button
                              onClick={() => aplicarDescuento(descuento.id)}
                            >
                              Aplicar descuento
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );
      }

      case "Servicios":
        return (
          <>
            <h1>Servicios</h1>
            <p>Administrá los servicios de la barbería.</p>

            <div className="panel-bloque">
              <h2>Agregar nuevo servicio</h2>

              {servicioEditando !== null && (
                <div className="panel-bloque">
                  <h2>Editar servicio</h2>

                  <form onSubmit={editarServicio}>
                    <div>
                      <label>Nombre</label>
                      <input
                        type="text"
                        value={nombreEditado}
                        onChange={(e) => setNombreEditado(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label>Precio</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={precioEditado}
                        onChange={(e) => setPrecioEditado(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label>Descripción</label>
                      <input
                        type="text"
                        value={descripcionEditada}
                        onChange={(e) => setDescripcionEditada(e.target.value)}
                      />
                    </div>

                    <button type="submit">Guardar cambios</button>

                    <button
                      type="button"
                      onClick={() => setServicioEditando(null)}
                    >
                      Cancelar
                    </button>
                  </form>
                </div>
              )}

              <form onSubmit={agregarServicio}>
                <div>
                  <label>Nombre del servicio</label>
                  <input
                    type="text"
                    value={nombreServicio}
                    onChange={(e) => setNombreServicio(e.target.value)}
                    placeholder="Ej: Corte clásico"
                    required
                  />
                </div>

                <div>
                  <label>Precio</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={precioServicio}
                    onChange={(e) => setPrecioServicio(e.target.value)}
                    placeholder="Ej: 7000"
                    required
                  />
                </div>

                <div>
                  <label>Descripción</label>
                  <input
                    type="text"
                    value={descripcionServicio}
                    onChange={(e) => setDescripcionServicio(e.target.value)}
                    placeholder="Descripción del servicio"
                  />
                </div>

                <button type="submit" disabled={guardandoServicio}>
                  {guardandoServicio ? "Guardando..." : "Agregar servicio"}
                </button>
              </form>
            </div>

            <div className="panel-bloque">
              <h2>Servicios disponibles</h2>

              {cargandoServicios ? (
                <p>Cargando servicios...</p>
              ) : errorServicios ? (
                <p>{errorServicios}</p>
              ) : servicios.length === 0 ? (
                <p>No hay servicios registrados.</p>
              ) : (
                <div className="tabla-contenedor">
                  <table>
                    <thead>
                      <tr>
                        <th>Servicio</th>
                        <th>Precio</th>
                        <th>Descripción</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>

                    <tbody>
                      {servicios.map((servicio) => (
                        <tr key={servicio.id}>
                          <td>{servicio.nombre}</td>
                          <td>
                            ${Number(servicio.precio).toLocaleString("es-AR")}
                          </td>
                          <td>{servicio.descripcion || "Sin descripción"}</td>
                          <td>
                            <button
                              onClick={() => {
                                setServicioEditando(servicio.id);
                                setNombreEditado(servicio.nombre);
                                setPrecioEditado(servicio.precio);
                                setDescripcionEditada(servicio.descripcion || "");
                              }}
                            >
                              Editar
                            </button>

                            <button
                              onClick={() => eliminarServicio(servicio.id)}
                            >
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );

      case "Estadísticas": {
        const turnosCompletados = turnos.filter(
          (turno) => turno.estado === "Completado"
        );

        const turnosPendientes = turnos.filter(
          (turno) => turno.estado === "Pendiente"
        );

        const turnosCancelados = turnos.filter(
          (turno) => turno.estado === "Cancelado"
        );

        const ingresos = turnosCompletados.reduce(
          (total, turno) =>
            total + Number(
              turno.precio_final ?? turno.precio_original ?? 0
            ),
          0
        );

        const serviciosSolicitados = Object.values(
          turnos.reduce((acumulado, turno) => {
            const nombre = turno.servicio || "Sin servicio";

            if (!acumulado[nombre]) {
              acumulado[nombre] = {
                nombre,
                cantidad: 0,
              };
            }

            acumulado[nombre].cantidad++;

            return acumulado;
          }, {})
        ).sort((a, b) => b.cantidad - a.cantidad);

        const totalPuntosClientes = clientes.reduce(
          (total, cliente) =>
            total + Number(cliente.puntos || 0),
          0
        );

        const porcentajeCompletados =
          turnos.length > 0
            ? Math.round(
                (turnosCompletados.length / turnos.length) * 100
              )
            : 0;

        return (
          <>
            <h1>Estadísticas</h1>
            <p>Consultá el rendimiento de tu barbería.</p>

            {cargandoTurnos || cargandoClientes ? (
              <p>Cargando estadísticas...</p>
            ) : errorTurnos ? (
              <p>{errorTurnos}</p>
            ) : (
              <>
                <div className="resumen-tarjetas">
                  <div className="resumen-card">
                    <h3>Total de turnos</h3>
                    <strong>{turnos.length}</strong>
                  </div>

                  <div className="resumen-card">
                    <h3>Completados</h3>
                    <strong>{turnosCompletados.length}</strong>
                  </div>

                  <div className="resumen-card">
                    <h3>Pendientes</h3>
                    <strong>{turnosPendientes.length}</strong>
                  </div>

                  <div className="resumen-card">
                    <h3>Cancelados</h3>
                    <strong>{turnosCancelados.length}</strong>
                  </div>
                </div>

                <div className="resumen-tarjetas">
                  <div className="resumen-card">
                    <h3>Ingresos por turnos completados</h3>
                    <strong>
                      ${ingresos.toLocaleString("es-AR")}
                    </strong>
                  </div>

                  <div className="resumen-card">
                    <h3>Clientes registrados</h3>
                    <strong>{clientes.length}</strong>
                  </div>
                </div>

                <div className="panel-bloque">
                  <h2>Servicios más solicitados</h2>

                  {serviciosSolicitados.length === 0 ? (
                    <p>Todavía no hay servicios solicitados.</p>
                  ) : (
                    <div className="tabla-contenedor">
                      <table>
                        <thead>
                          <tr>
                            <th>Servicio</th>
                            <th>Cantidad de turnos</th>
                          </tr>
                        </thead>

                        <tbody>
                          {serviciosSolicitados.map((servicio) => (
                            <tr key={servicio.nombre}>
                              <td>{servicio.nombre}</td>
                              <td>{servicio.cantidad}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="panel-bloque">
                  <h2>Resumen de actividad</h2>

                  <div className="estadisticas-resumen">
                    <div className="estadistica-actividad">
                      <span className="estadistica-icono">📊</span>

                      <div>
                        <h3>Turnos completados</h3>
                        <strong>{porcentajeCompletados}%</strong>
                        <p>Porcentaje de reservas completadas</p>
                      </div>
                    </div>

                    <div className="estadistica-actividad">
                      <span className="estadistica-icono">⭐</span>

                      <div>
                        <h3>Puntos acumulados</h3>
                        <strong>{totalPuntosClientes}</strong>
                        <p>Puntos obtenidos por los clientes</p>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        );
      }

      default:
        return <h1>Inicio</h1>;
    }
  }

  return (
    <div className="panel-dueno">
      <aside className="panel-sidebar">
        <div className="panel-logo">
          <img src="/img/logo.png" alt="MiTurno" />
          <h2>MiTurno</h2>
        </div>

        <nav className="panel-menu">
          {opciones.map((opcion) => (
            <button
              key={opcion}
              className={
                seccion === opcion ? "menu-item activo" : "menu-item"
              }
              onClick={() => setSeccion(opcion)}
            >
              {opcion}
            </button>
          ))}
        </nav>

        <button className="cerrar-sesion" onClick={alCerrarSesion}>
          Cerrar sesión
        </button>
      </aside>

      <main className="panel-contenido">
        <header className="panel-header">
          <h2>Panel del dueño</h2>
          <span>MiTurno</span>
        </header>

        <section className="panel-seccion">
          {mostrarContenido()}
        </section>
      </main>
    </div>
  );
}

export default PanelDueno;
