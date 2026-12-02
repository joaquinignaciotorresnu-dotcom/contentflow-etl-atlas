use("contentflow")
const nuevasReacciones = Array.from({ length: 20 }, (_, i) => ({
  usuario_id: `user_${(i % 20) + 1}`,
  publicacion_id: `pub_${(i % 20) + 1}`,
  tipo_reaccion: i % 3 === 0 ? "Me gusta" : (i % 3 === 1 ? "Me divierte" : "Me encanta"),
  fecha: `2026-12-02T10:${String(i).padStart(2, "0")}:00`
}));
db.reacciones.insertMany(nuevasReacciones);
db.reacciones.countDocuments();