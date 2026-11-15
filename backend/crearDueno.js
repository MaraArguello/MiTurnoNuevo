
const readline = require("readline");
const bcrypt = require("bcryptjs");
const conexion = require("./src/config/db");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function preguntar(texto) {
  return new Promise((resolve) => {
    rl.question(texto, resolve);
  });
}

async function crearDueno() {
  try {
    const nombre = (await preguntar("Nombre del dueño: ")).trim();
    const email = (await preguntar("Email del dueño: "))
      .trim()
      .toLowerCase();
    const password = await preguntar("Contraseña: ");

    if (!nombre || !email || password.length < 6) {
      console.log("Completá los datos. La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    conexion.query(
      "INSERT INTO duenos (nombre, email, password) VALUES (?, ?, ?)",
      [nombre, email, passwordHash],
      (error) => {
        if (error) {
          if (error.code === "ER_DUP_ENTRY") {
            console.log("Ese email ya está registrado como dueño.");
          } else {
            console.error("Error al crear el dueño:", error.message);
          }
        } else {
          console.log("¡Cuenta del dueño creada correctamente!");
        }

        conexion.end();
        rl.close();
      }
    );
  } catch (error) {
    console.error("Error:", error.message);
    conexion.end();
    rl.close();
  }
}

crearDueno();
