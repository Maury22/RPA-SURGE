// ============================================================
// prestaciones/parsers/ros_medical.js — ROS Medical (CUIT 30-71197472-1)
// Usa el motor común de prestaciones. Si este proveedor necesita una regla propia,
// agregar la función "ajustar(datos, texto)" y devolver los datos corregidos.
// ============================================================

const { crearProveedor } = require('./base');

module.exports = crearProveedor({
    nombre: 'ROS Medical',
    cuit: '30711974721',
    nombres: [/ROS[\s-]?MEDICAL/i],
});
