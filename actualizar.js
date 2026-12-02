const srcDb = db.getSiblingDB("contentflow");
const dstDb = db.getSiblingDB("contentflow_analitica");

// Cargar colecciones base en memoria (son pocos documentos: ~6.000 en total)
const publicaciones = srcDb.publicaciones.find().toArray();
const usuarios = srcDb.usuarios.find().toArray();
const campanas = srcDb.campanas.find().toArray();
const reacciones = srcDb.reacciones_limpias.find().toArray();
const comentarios = srcDb.comentarios.find({
  comentario: { $exists: true, $ne: null, $type: "string" }
}).toArray().filter(c => c.comentario.trim().length > 0);

// Mapas de conteo rápido O(1)
const reacPorPub = {};
const reacPorUser = {};
for (const r of reacciones) {
  reacPorPub[r.publicacion_id] = (reacPorPub[r.publicacion_id] || 0) + 1;
  reacPorUser[r.usuario_id] = (reacPorUser[r.usuario_id] || 0) + 1;
}

const commPorPub = {};
const commPorUser = {};
for (const c of comentarios) {
  commPorPub[c.publicacion_id] = (commPorPub[c.publicacion_id] || 0) + 1;
  commPorUser[c.usuario_id] = (commPorUser[c.usuario_id] || 0) + 1;
}

const pubsPorUser = {};
for (const p of publicaciones) {
  pubsPorUser[p.usuario_id] = (pubsPorUser[p.usuario_id] || 0) + 1;
}

// T2: interacciones_publicacion (600 docs)
const docsInteracciones = publicaciones.map(p => {
  const fechaDt = new Date(p.fecha_publicacion);
  const rCount = reacPorPub[p._id] || 0;
  const cCount = commPorPub[p._id] || 0;
  return {
    _id: p._id,
    categoria: p.categoria,
    tipo: p.tipo,
    fecha_publicacion: fechaDt,
    hora: fechaDt.getUTCHours(),
    reacciones: rCount,
    comentarios: cCount,
    interacciones: rCount + cCount
  };
});

dstDb.interacciones_publicacion.deleteMany({});
dstDb.interacciones_publicacion.insertMany(docsInteracciones);

// T3 y T4: actividad_usuario (300 docs)
const docsUsuarios = usuarios.map(u => {
  const pTrim = (u.pais || "").trim();
  const paisLimpio = pTrim.length > 0 ? pTrim[0].toUpperCase() + pTrim.slice(1).toLowerCase() : "";
  const totalInter = (pubsPorUser[u._id] || 0) + (reacPorUser[u._id] || 0) + (commPorUser[u._id] || 0);
  
  let segmento = "Inactivo";
  if (totalInter >= 40) segmento = "Alto";
  else if (totalInter >= 10) segmento = "Medio";
  else if (totalInter >= 1) segmento = "Bajo";

  return {
    _id: u._id,
    nombre: u.nombre,
    pais: paisLimpio,
    dispositivo: u.dispositivo,
    interacciones: totalInter,
    segmento: segmento
  };
});

dstDb.actividad_usuario.deleteMany({});
dstDb.actividad_usuario.insertMany(docsUsuarios);

// T5 y T6: cumplimiento_campanas (12 docs)
const docsCampanas = campanas.map(camp => {
  const pubsAsociadas = camp.publicaciones_asociadas || [];
  let rLogradas = 0;
  let cLogrados = 0;
  
  for (const pubId of pubsAsociadas) {
    rLogradas += (reacPorPub[pubId] || 0);
    cLogrados += (commPorPub[pubId] || 0);
  }

  const metaR = (camp.metricas_objetivo && camp.metricas_objetivo.reacciones) || 0;
  const metaC = (camp.metricas_objetivo && camp.metricas_objetivo.comentarios) || 0;

  const cumpR = metaR > 0 ? Math.round((rLogradas / metaR) * 1000) / 10 : 0;
  const cumpC = metaC > 0 ? Math.round((cLogrados / metaC) * 1000) / 10 : 0;

  let estado = "No cumplida";
  if (cumpR >= 100 && cumpC >= 100) estado = "Cumplida";
  else if (cumpR >= 100 || cumpC >= 100) estado = "Parcial";

  return {
    _id: camp._id,
    nombre: camp.nombre,
    reacciones_logradas: rLogradas,
    comentarios_logrados: cLogrados,
    meta_reacciones: metaR,
    meta_comentarios: metaC,
    cumplimiento_reacciones: cumpR,
    cumplimiento_comentarios: cumpC,
    estado: estado
  };
});

dstDb.cumplimiento_campanas.deleteMany({});
dstDb.cumplimiento_campanas.insertMany(docsCampanas);

print("Actualización completada:");
print("interacciones_publicacion:", dstDb.interacciones_publicacion.countDocuments());
print("actividad_usuario:", dstDb.actividad_usuario.countDocuments());
print("cumplimiento_campanas:", dstDb.cumplimiento_campanas.countDocuments());