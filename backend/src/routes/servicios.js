const express = require("express");
const router = express.Router();
const conexion = require("../config/db");

// Obtener todos los servicios
router.get("/", (req, res) => {
  const sql = "SELECT * FROM servicios ORDER BY id ASC";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al obtener servicios:", error);
      return res.status(500).json({
        mensaje: "Error al obtener los servicios",
      });
    }

    res.json(resultados);
  });
});

module.exports = router;