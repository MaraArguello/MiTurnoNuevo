
import { useState, useEffect } from "react";
import "./App.css";
import Acceso from "./Acceso.jsx";
import DuenoLogin from "./DuenoLogin.jsx";
import PanelDueno from "./PanelDueno.jsx";
import Footer from "./footer.jsx";

function App() {
  const [pantalla, setPantalla] = useState("inicio");
  const [turnoConfirmado, setTurnoConfirmado] = useState(null);
  const [turnosOcupados, setTurnosOcupados] = useState([]);
  const [fechaSeleccionada, setFechaSeleccionada] = useState("");
  const [cargando, setCargando] = useState(false);
  const [horarioSeleccionado, setHorarioSeleccionado] = useState("");
  const [usuarioActual, setUsuarioActual] = useState(null);
  const [puntos, setPuntos] = useState(0);
  const [misCanjes, setMisCanjes] = useState([]);
  const [cargandoPuntos, setCargandoPuntos] = useState(false);

  // HORARIOS DE ATENCIÓN
  const [horariosAtencion, setHorariosAtencion] = useState([]);
  const [cargandoHorarios, setCargandoHorarios] = useState(true);

  // SERVICIOS
  const [servicios, setServicios] = useState([]);
  const [servicioSeleccionado, setServicioSeleccionado] = useState("");
  const [cargandoServicios, setCargandoServicios] = useState(true);

  // CARGAR TURNOS
  useEffect(() => {
    async function cargarTurnos() {
      try {
        const respuesta = await fetch(
          "http://127.0.0.1:3001/api/turnos"
        );

        if (!respuesta.ok) {
          throw new Error("No se pudieron cargar los turnos");
        }

        const turnos = await respuesta.json();
        setTurnosOcupados(turnos);
      } catch (error) {
        console.error("Error al cargar turnos:", error);
      }
    }

    cargarTurnos();
  }, []);

  // CARGAR SERVICIOS DESDE MYSQL
  useEffect(() => {
    async function cargarServicios() {
      try {
        const respuesta = await fetch(
          "http://127.0.0.1:3001/api/servicios"
        );

        if (!respuesta.ok) {
          throw new Error("No se pudieron cargar los servicios");
        }

        const resultado = await respuesta.json();
        setServicios(resultado);
      } catch (error) {
        console.error("Error al cargar servicios:", error);
      } finally {
        setCargandoServicios(false);
      }
    }

    cargarServicios();
  }, []);

  // CARGAR HORARIOS DE ATENCIÓN
  useEffect(() => {
    async function cargarHorariosAtencion() {
      try {
        const respuesta = await fetch(
          "http://127.0.0.1:3001/api/turnos/horarios-atencion"
        );

        if (!respuesta.ok) {
          throw new Error("No se pudieron cargar los horarios.");
        }

        const resultado = await respuesta.json();
        setHorariosAtencion(resultado);
      } catch (error) {
        console.error("Error al cargar horarios:", error);
      } finally {
        setCargandoHorarios(false);
      }
    }

    cargarHorariosAtencion();
  }, []);

  // OBTENER HORARIOS DISPONIBLES SEGÚN LA AGENDA DEL DUEÑO
  function obtenerHorariosDisponibles() {
    if (!fechaSeleccionada || cargandoHorarios) {
      return [];
    }

    const [anio, mes, dia] = fechaSeleccionada.split("-").map(Number);
    const fecha = new Date(anio, mes - 1, dia);

    const dias = [
      "Domingo",
      "Lunes",
      "Martes",
      "Miércoles",
      "Jueves",
      "Viernes",
      "Sábado",
    ];

    const diaSemana = dias[fecha.getDay()];

    const configuracion = horariosAtencion.find(
      (item) => item.dia_semana === diaSemana
    );

    if (!configuracion || Number(configuracion.activo) !== 1) {
      return [];
    }

    const apertura = String(configuracion.hora_apertura).slice(0, 5);
    const cierre = String(configuracion.hora_cierre).slice(0, 5);

    const disponibles = [];

    let horaActual = apertura;

    while (horaActual < cierre) {
      disponibles.push(horaActual);

      const [hora, minutos] = horaActual.split(":").map(Number);
      const siguiente = hora * 60 + minutos + 60;

      const nuevaHora = String(
        Math.floor(siguiente / 60)
      ).padStart(2, "0");

      const nuevosMinutos = String(
        siguiente % 60
      ).padStart(2, "0");

      horaActual = `${nuevaHora}:${nuevosMinutos}`;
    }

    return disponibles;
  }

  // ABRIR RESERVA
  function abrirReserva() {
    setPantalla("acceso");
  }

  // INGRESAR COMO CLIENTE
  function entrar(usuario) {
    setUsuarioActual(usuario);
    setPantalla("reserva");
  }

  // CARGAR PUNTOS
  async function cargarMisPuntos() {
    const token = localStorage.getItem("token");

    if (!token) {
      alert("Iniciá sesión para consultar tus puntos.");
      setPantalla("acceso");
      return;
    }

    setCargandoPuntos(true);

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/auth/mis-puntos",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los puntos."
        );
      }

      setPuntos(resultado.puntos);
      setPantalla("puntos");

      cargarMisCanjes();
    } catch (error) {
      console.error("Error al cargar puntos:", error);
      alert(error.message);
    } finally {
      setCargandoPuntos(false);
    }
  }

  // CARGAR DESCUENTOS DISPONIBLES
  async function cargarMisCanjes() {
    const token = localStorage.getItem("token");

    if (!token) return;

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/auth/mis-canjes",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los canjes."
        );
      }

      if (!Array.isArray(resultado)) {
        throw new Error(
          "La respuesta de los canjes no tiene el formato esperado."
        );
      }

      setMisCanjes(resultado);
    } catch (error) {
      console.error("Error al cargar los canjes:", error);
      setMisCanjes([]);
    }
  }

  // CANJEAR PUNTOS
  async function canjearPuntos(costo) {
    const token = localStorage.getItem("token");

    if (!token) {
      alert("Iniciá sesión nuevamente.");
      setPantalla("acceso");
      return;
    }

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/auth/canjear-puntos",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ costo }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo realizar el canje."
        );
      }

      setPuntos(resultado.puntos);

      await cargarMisCanjes();

      alert(resultado.mensaje);
    } catch (error) {
      console.error("Error al canjear:", error);
      alert(error.message);
    }
  }

  // INGRESAR COMO DUEÑO
  async function ingresarDueno(datos) {
    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/duenos/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(datos),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        alert(resultado.error || "No se pudo iniciar sesión.");
        return;
      }

      localStorage.setItem("tokenDueno", resultado.token);

      const verificacion = await fetch(
        "http://127.0.0.1:3001/api/duenos/verificar",
        {
          headers: {
            Authorization: `Bearer ${resultado.token}`,
          },
        }
      );

      if (!verificacion.ok) {
        localStorage.removeItem("tokenDueno");
        alert("No se pudo verificar el acceso del dueño.");
        return;
      }

      setPantalla("panel-dueno");
    } catch (error) {
      console.error("Error al iniciar sesión del dueño:", error);
      alert("No se pudo conectar con el servidor.");
    }
  }

  // VOLVER AL INICIO
  function volverAlInicio() {
    setTurnoConfirmado(null);
    setFechaSeleccionada("");
    setHorarioSeleccionado("");
    setServicioSeleccionado("");
    setPantalla("inicio");
  }

  // SOLICITAR OTRO TURNO
  function solicitarOtroTurno() {
    setTurnoConfirmado(null);
    setFechaSeleccionada("");
    setHorarioSeleccionado("");
    setServicioSeleccionado("");
  }

  // CONFIRMAR TURNO
  async function confirmarTurno(e) {
    e.preventDefault();

    if (cargando) return;

    if (!fechaSeleccionada) {
      alert("Elegí una fecha.");
      return;
    }

    if (!horarioSeleccionado) {
      alert("Elegí un horario.");
      return;
    }

    if (!servicioSeleccionado) {
      alert("Elegí un servicio.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      alert("Tu sesión venció. Iniciá sesión nuevamente.");
      setUsuarioActual(null);
      setPantalla("acceso");
      return;
    }

    const datos = new FormData(e.currentTarget);

    const nuevoTurno = {
      servicio: servicioSeleccionado,
      fecha: datos.get("fecha"),
      horario: horarioSeleccionado,
    };

    setCargando(true);

    try {
      const respuesta = await fetch(
        "http://127.0.0.1:3001/api/turnos",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(nuevoTurno),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        if (respuesta.status === 401) {
          localStorage.removeItem("token");
          setUsuarioActual(null);
          setPantalla("acceso");
          alert("Tu sesión venció. Iniciá sesión nuevamente.");
          return;
        }

        alert(resultado.error || "No se pudo guardar el turno.");
        return;
      }

      const turnoGuardado = {
        ...nuevoTurno,
        id: resultado.id,
        nombre: resultado.nombre,
        precio_original: resultado.precio_original,
        descuento_porcentaje: resultado.descuento_porcentaje,
        precio_final: resultado.precio_final,
      };

      setTurnosOcupados((anteriores) => [
        ...anteriores,
        turnoGuardado,
      ]);

      setTurnoConfirmado(turnoGuardado);
    } catch (error) {
      console.error("Error al guardar el turno:", error);

      alert(
        "No se pudo conectar con el servidor. Revisá que el backend esté funcionando."
      );
    } finally {
      setCargando(false);
    }
  }

  // PANTALLA DE LOGIN DEL DUEÑO
  if (pantalla === "dueno") {
    return (
      <DuenoLogin
        alVolver={() => setPantalla("inicio")}
        alIngresar={ingresarDueno}
      />
    );
  }

  // PANEL DEL DUEÑO
  if (pantalla === "panel-dueno") {
    return (
      <PanelDueno alCerrarSesion={volverAlInicio} />
    );
  }

  // ACCESO DEL CLIENTE
  if (pantalla === "acceso") {
    return (
      <Acceso
        alIngresar={entrar}
        volver={() => setPantalla("inicio")}
      />
    );
  }

  // PANTALLA DE PUNTOS
  if (pantalla === "puntos") {
    return (
      <div className="pagina-puntos">
        <header className="encabezado-puntos">
          <img src="/img/logo.png" alt="MiTurno" />

          <button onClick={() => setPantalla("reserva")}>
            Volver
          </button>
        </header>

        <main className="contenido-puntos">
          <h2>Tus Puntos</h2>

          <section className="tarjeta-puntos">
            <h3>{puntos}</h3>
            <p>Puntos</p>

            <div className="barra-progreso">
              <div
                className="progreso-actual"
                style={{
                  width: `${Math.min((puntos / 800) * 100, 100)}%`,
                }}
              ></div>
            </div>

            <span>{puntos}/800</span>
          </section>

          <section className="seccion-recompensas">
            <h3>Recompensas</h3>

            <div className="grilla-recompensas">
              <article className="tarjeta-recompensa">
                <span>100 puntos</span>
                <h4>-15%</h4>

                <button
                  disabled={puntos < 100}
                  onClick={() => canjearPuntos(100)}
                >
                  Canjear
                </button>
              </article>

              <article className="tarjeta-recompensa">
                <span>400 puntos</span>
                <h4>-50%</h4>

                <button
                  disabled={puntos < 400}
                  onClick={() => canjearPuntos(400)}
                >
                  Canjear
                </button>
              </article>

              <article className="tarjeta-recompensa">
                <span>800 puntos</span>
                <h4>-100%</h4>

                <button
                  disabled={puntos < 800}
                  onClick={() => canjearPuntos(800)}
                >
                  Canjear
                </button>
              </article>
            </div>
          </section>

          <section className="seccion-recompensas">
            <h3>Mis descuentos disponibles</h3>

            {misCanjes.length === 0 ? (
              <p>Todavía no tenés descuentos disponibles.</p>
            ) : (
              <div className="grilla-recompensas">
                {misCanjes.map((canje) => (
                  <article
                    className="tarjeta-recompensa"
                    key={canje.id}
                  >
                    <h4>-{canje.descuento_porcentaje}%</h4>

                    <p>Recompensa canjeada</p>

                    <span>
                      {canje.puntos_utilizados} puntos utilizados
                    </span>

                    <p>Estado: {canje.estado}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    );
  }

  // PANTALLA DE RESERVA
  if (pantalla === "reserva") {
    return (
      <>
        {turnoConfirmado ? (
          <div className="confirmacion-pagina">
            <section className="confirmacion">
              <img
                src="/img/logo.png"
                alt="MiTurno"
                className="logo-imagen"
              />

              <h2>¡Turno solicitado!</h2>

              <p className="texto-confirmacion">
                Estos son los datos de tu reserva:
              </p>

              <div className="tarjeta-confirmacion">
                <p>
                  <strong>Nombre:</strong> {turnoConfirmado.nombre}
                </p>

                <p>
                  <strong>Servicio:</strong> {turnoConfirmado.servicio}
                </p>

                <p>
                  <strong>Fecha:</strong> {turnoConfirmado.fecha}
                </p>

                <p>
                  <strong>Horario:</strong> {turnoConfirmado.horario}
                </p>

                <p>
                  <strong>Precio original:</strong>{" "}
                  ${Number(
                    turnoConfirmado.precio_original
                  ).toLocaleString("es-AR")}
                </p>

                <p>
                  <strong>Descuento aplicado:</strong>{" "}
                  {turnoConfirmado.descuento_porcentaje}%
                </p>

                <p>
                  <strong>Precio final:</strong>{" "}
                  ${Number(
                    turnoConfirmado.precio_final
                  ).toLocaleString("es-AR")}
                </p>
              </div>

              <button
                className="boton-confirmacion"
                onClick={solicitarOtroTurno}
              >
                Solicitar otro turno
              </button>
            </section>
          </div>
        ) : (
          <div className="pagina">
            <div className="logo-reserva">
              <img
                src="/img/logo.png"
                alt="MiTurno"
                className="logo-imagen"
              />
            </div>

            <main className="contenido">
              <form
                id="reservar"
                className="reserva-cliente"
                onSubmit={confirmarTurno}
              >
                <label className="campo-cliente">
                  <span>👤</span>

                  <input
                    name="nombre"
                    value={
                      usuarioActual
                        ? `${usuarioActual.nombre} ${usuarioActual.apellido}`
                        : ""
                    }
                    readOnly
                  />
                </label>

                <label className="campo-reserva">
                  Servicio

                  <select
                    name="servicio"
                    required
                    value={servicioSeleccionado}
                    onChange={(e) =>
                      setServicioSeleccionado(e.target.value)
                    }
                    disabled={
                      cargandoServicios || servicios.length === 0
                    }
                  >
                    <option value="">
                      {cargandoServicios
                        ? "Cargando servicios..."
                        : "Seleccioná un servicio"}
                    </option>

                    {servicios.map((servicio) => (
                      <option
                        key={servicio.id}
                        value={servicio.nombre}
                      >
                        {servicio.nombre} - $
                        {Number(servicio.precio).toLocaleString("es-AR")}
                      </option>
                    ))}
                  </select>
                </label>

                {servicioSeleccionado && (
                  <p>
                    Precio: $
                    {Number(
                      servicios.find(
                        (servicio) =>
                          servicio.nombre === servicioSeleccionado
                      )?.precio || 0
                    ).toLocaleString("es-AR")}
                  </p>
                )}

                <label className="campo-reserva">
                  Fecha

                  <input
                    name="fecha"
                    type="date"
                    required
                    min={new Date().toLocaleDateString("en-CA")}
                    value={fechaSeleccionada}
                    onChange={(e) => {
                      setFechaSeleccionada(e.target.value);
                      setHorarioSeleccionado("");
                    }}
                  />
                </label>

                <div className="seleccion-horario">
                  <p>Horario</p>

                  <div className="grilla-horarios">
                    {!fechaSeleccionada ? (
                      <p>Primero seleccioná una fecha.</p>
                    ) : cargandoHorarios ? (
                      <p>Cargando horarios...</p>
                    ) : obtenerHorariosDisponibles().length === 0 ? (
                      <p>
                        No hay atención disponible para este día.
                      </p>
                    ) : (
                      obtenerHorariosDisponibles().map((hora) => {
                        const ocupado = turnosOcupados.some(
                          (turno) =>
                            String(turno.fecha).slice(0, 10) ===
                              fechaSeleccionada &&
                            String(turno.horario).slice(0, 5) === hora
                        );

                        return (
                          <button
                            key={hora}
                            type="button"
                            disabled={ocupado}
                            className={
                              horarioSeleccionado === hora
                                ? "horario activo"
                                : "horario"
                            }
                            onClick={() =>
                              setHorarioSeleccionado(hora)
                            }
                          >
                            {ocupado ? `${hora} - Ocupado` : hora}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <button
                  className="boton boton-reserva"
                  type="submit"
                  disabled={
                    cargando ||
                    cargandoServicios ||
                    cargandoHorarios ||
                    servicios.length === 0
                  }
                >
                  {cargando ? "Guardando..." : "Reservar"}
                </button>

                <button
                  className="boton boton-puntos"
                  type="button"
                  onClick={cargarMisPuntos}
                  disabled={cargandoPuntos}
                >
                  {cargandoPuntos ? "Cargando..." : "Mis Puntos"}
                </button>

                <button
                  className="volver-inicio-reserva"
                  type="button"
                  onClick={() => setPantalla("inicio")}
                >
                  Volver al inicio
                </button>
              </form>
            </main>
          </div>
        )}
      </>
    );
  }

  // PANTALLA PRINCIPAL
  return (
    <div className="pagina">
      <header className="barra">
        <div className="logo">
          <img src="/img/Nexo.png" alt="Nexo Barber" />
        </div>

        <nav>
          <a href="#galeria">Galería</a>
          <a href="#servicios">Servicios</a>
          <a href="#ubicacion">Ubicación</a>

          <button
            className="boton boton-dueno"
            onClick={() => setPantalla("dueno")}
          >
            Dueño
          </button>

          <button
            className="boton"
            onClick={abrirReserva}
          >
            Reservar turno
          </button>
        </nav>
      </header>

      <section className="portada">
        <div className="portada-texto">
          <h1>NEXO BARBER</h1>
          <h2>Estilo y precisión en cada corte</h2>

          <p className="descripcion">
            Cortes de calidad, atención personalizada y un estilo pensado para vos.
          </p>
        </div>
      </section>

      <main className="contenido">
        <section id="galeria">
          <h2>Nuestros trabajos</h2>
          <p>Conocé algunos de nuestros cortes y estilos.</p>

          <div className="galeria">
            {[10, 11, 12, 13, 14, 15].map((numero) => (
              <img
                key={numero}
                src={`/img/galeria/${numero}.png`}
                alt={`Corte ${numero}`}
              />
            ))}
          </div>
        </section>

        <section id="servicios">
          <h2>Nuestros servicios</h2>

          <div className="tarjetas">
            {servicios.map((servicio) => (
              <article key={servicio.id}>
                <h3>{servicio.nombre}</h3>
                <p>{servicio.descripcion}</p>

                <strong>
                  ${Number(servicio.precio).toLocaleString("es-AR")}
                </strong>
              </article>
            ))}
          </div>
        </section>

        <section id="ubicacion">
          <h2>Ubicación y contacto</h2>

          <p className="texto-ubicacion">
            Encontranos en Benito Juárez y vení a conocer nuestro local.
          </p>

          <div className="contenedor-ubicacion">
            <div className="datos-ubicacion">
              <article className="tarjeta-ubicacion">
                <span className="icono-ubicacion">⌖</span>

                <div>
                  <h3>Ubicación</h3>
                  <p>Benito Juárez, Buenos Aires</p>
                </div>
              </article>

              <article className="tarjeta-ubicacion">
                <span className="icono-ubicacion">◷</span>

                <div>
                  <h3>Horarios de atención</h3>

                  {cargandoHorarios ? (
                    <p>Cargando horarios...</p>
                  ) : horariosAtencion.length === 0 ? (
                    <p>Consultá por nuestros horarios.</p>
                  ) : (
                    horariosAtencion.map((horario) => (
                      <p key={horario.dia_semana}>
                        <strong>{horario.dia_semana}:</strong>{" "}
                        {Number(horario.activo) === 1
                          ? `${String(horario.hora_apertura).slice(0, 5)} a ${String(horario.hora_cierre).slice(0, 5)} hs.`
                          : "Cerrado"}
                      </p>
                    ))
                  )}
                </div>
              </article>

              <article className="tarjeta-ubicacion">
                <span className="icono-ubicacion">✉</span>

                <div>
                  <h3>Contacto</h3>
                  <p>Consultá por turnos y disponibilidad.</p>
                </div>
              </article>
            </div>

            <div className="mapa">
              <iframe
                title="Ubicación de Nexo Barber"
                src="https://www.google.com/maps?q=Benito%20Juarez%20Buenos%20Aires&output=embed"
                width="100%"
                height="350"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default App;
