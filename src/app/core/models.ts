export type RolUsuario = 'MERCHANT' | 'ADMIN';

export interface UsuarioWeb {
  id: string;
  rol: RolUsuario;
  nombre: string;
  negocio: string;
}

export interface SesionWeb {
  usuario: UsuarioWeb;
  expiraEn: string;
  tokenCsrf: string;
}

export interface ProductoCatalogo {
  id: string;
  codigo: string | null;
  nombre: string;
  precio: number;
  precio_costo: number | null;
  categoria: string | null;
  activo: boolean;
  imagen_url: string | null;
  stock: number | null;
  stock_minimo: number | null;
  actualizado_en: string;
}

export interface ProductoCrearPayload {
  codigo?: string | null;
  nombre: string;
  precio: number;
  precio_costo?: number | null;
  categoria?: string | null;
  stock?: number | null;
  stock_minimo?: number | null;
}

export interface ProductoEditarPayload {
  codigo?: string | null;
  nombre?: string;
  precio?: number;
  precio_costo?: number | null;
  categoria?: string | null;
  activo?: boolean;
  stock?: number | null;
  stock_minimo?: number | null;
}

export interface ResultadoImportacionProductos {
  productos: ProductoCatalogo[];
  total_importados: number;
}

export interface CuotaProximaResumen {
  id: string;
  ventaId: string;
  clienteNombre: string;
  numero: number;
  fechaVencimiento: string;
  saldo: number;
  estado: string;
}

export interface ResumenComercioWeb {
  totalVentasMes: number;
  totalEgresosMes: number;
  balanceMes: number;
  saldoPorCobrar: number;
  creditosActivos: number;
  totalClientes: number;
  hoy: string;
  proximasCuotas: CuotaProximaResumen[];
}

export type ComportamientoPagoCliente = 'puntual' | 'con_atrasos' | 'moroso' | 'sin_creditos';

export interface ClienteComercioWeb {
  id: string;
  nombre: string;
  telefono: string;
  direccion: string | null;
  notas: string | null;
  recordatoriosActivos: boolean;
  limiteCredito: number | null;
  comportamientoPago?: ComportamientoPagoCliente;
  saldoPendiente: number;
  creditosActivos: number;
  actualizadoEn: string;
}

export interface DetalleClienteComercioWeb {
  cliente: {
    id: string;
    nombre: string;
    telefono: string;
    direccion: string | null;
    notas: string | null;
    recordatoriosActivos: boolean;
    limiteCredito: number | null;
    comportamientoPago: ComportamientoPagoCliente;
    actualizadoEn: string;
  };
  resumen: {
    saldoPendiente: number;
    montoVencido: number;
    creditosActivos: number;
    limiteCredito: number | null;
    creditoDisponible: number | null;
    proximaCuota: {
      ventaId: string;
      numero: number;
      fechaVencimiento: string;
      saldo: number;
      estado: string;
    } | null;
    ultimaActividad: string | null;
  };
  creditos: {
    ventaId: string;
    fecha: string;
    total: number;
    pagoInicial: number;
    pagado: number;
    saldo: number;
    estado: string;
    numeroCuotas: number | null;
    frecuencia: string | null;
    revisar: boolean;
    codigoComprobante: string | null;
    cuotas: {
      id: string;
      numero: number;
      fechaVencimiento: string;
      monto: number;
      montoPagado: number;
      saldo: number;
      estado: string;
    }[];
  }[];
  historial: {
    id: string;
    tipoMovimiento: 'venta' | 'pago';
    ventaId: string;
    fecha: string;
    titulo: string;
    estado: string;
    importe: number;
    esAnulado: boolean;
    motivoAnulacion: string | null;
    revisar: boolean;
    codigoComprobante: string | null;
    metodoPago?: 'efectivo' | 'transferencia';
    referencia?: string | null;
  }[];
  consultadoEn: string;
}

export interface VentaComercioWeb {
  id: string;
  clienteId: string | null;
  clienteNombre: string;
  modalidad: 'contado' | 'credito';
  total: number;
  pagado: number;
  saldo: number;
  fecha: string;
  estado: 'pagada' | 'abonada' | 'pendiente' | 'vencida' | 'anulada';
  codigoComprobante: string | null;
}

export interface DetalleVentaComercioWeb {
  id: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  modalidad: 'contado' | 'credito';
  total: number;
  pagado: number;
  saldo: number;
  revisar?: boolean;
  excedenteTotal?: number;
  fecha: string;
  estado: string;
  numeroCuotas: number | null;
  frecuencia: string | null;
  codigoComprobante: string | null;
  items: { id: string; concepto: string; cantidad: number; precioUnitario: number }[];
  cuotas: {
    id: string;
    numero: number;
    fechaVencimiento: string;
    monto: number;
    montoPagado: number;
    estado: string;
  }[];
  abonos: {
    id: string;
    monto: number;
    montoRecibido?: number;
    montoAplicado?: number;
    excedente?: number;
    revisar?: boolean;
    fecha: string;
    metodoPago: string;
    referencia: string | null;
    tipo: string;
    estado: string;
    motivoAnulacion?: string | null;
    codigoComprobante: string | null;
    comprobanteImagenUrl: string | null;
  }[];
}

export interface EgresoComercioWeb {
  id: string;
  tipo: 'gasto' | 'inversion';
  concepto: string;
  monto: number;
  fecha: string;
  estado: 'vigente' | 'anulado';
  motivoAnulacion: string | null;
  actualizadoEn: string;
}

export interface CuentaCobroWeb {
  id: string;
  posicion: number;
  banco: string;
  tipo_cuenta: string;
  numero_cuenta: string;
  titular: string;
}

export interface ConfigRecordatoriosWeb {
  dias_antes: number;
  aviso_dia_vencimiento: boolean;
  frecuencia_mora: number;
  max_recordatorios: number;
  hora_envio: string;
  plantilla_mensaje: string;
}

export type PeriodoEstadisticasAdmin = 'diario' | 'semanal' | 'mensual';

export interface ResumenAdmin {
  totalComerciantes: number;
  generadoEn: string;
}

export interface PuntoEstadisticaRegistro {
  inicio: string;
  fin: string;
  total: number;
}

export interface EstadisticasRegistrosAdmin {
  periodo: PeriodoEstadisticasAdmin;
  zona: string;
  desde: string;
  hasta: string;
  puntos: PuntoEstadisticaRegistro[];
}

export interface CuentaComercianteAdmin {
  id: string;
  nombre: string;
  negocio: string;
  esCuentaPrueba?: boolean;
  fechaRegistro: string;
}

export interface MetricaCohorteRetencionAdmin {
  dia: 7 | 30;
  elegibles: number;
  activos: number;
  porcentaje: number | null;
  sinDatosSuficientes: boolean;
}

export interface MetricasPilotoAdmin {
  zona: 'America/Guayaquil';
  fechaCorte: string;
  generadoEn: string;
  totalComerciantesValidos: number;
  cuentasPruebaExcluidas: number;
  activos7d: number;
  activos30d: number;
  primeraVenta: {
    conVenta: number;
    total: number;
    porcentaje: number;
  };
  retencionD7: MetricaCohorteRetencionAdmin;
  retencionD30: MetricaCohorteRetencionAdmin;
  canal: {
    estado: 'sin_atribuir';
    etiqueta: 'Sin atribuir';
    nota: string;
  };
}

export interface ListaCuentasAdmin {
  datos: CuentaComercianteAdmin[];
  paginacion: {
    pagina: number;
    limite: number;
    totalRegistros: number;
    totalPaginas: number;
  };
}

export type CategoriaSolicitudWeb = 'nueva_funcion' | 'mejora' | 'fallo';
export type EstadoSolicitudWeb = 'pendiente' | 'en_revision' | 'implementada' | 'descartada';

export interface SolicitudMejoraWeb {
  id: string;
  usuario_id: string;
  categoria: CategoriaSolicitudWeb;
  titulo: string;
  descripcion: string;
  estado: EstadoSolicitudWeb;
  nota_admin: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface SolicitudMejoraAdminWeb extends SolicitudMejoraWeb {
  comerciante_nombre: string;
  comerciante_negocio: string;
  comerciante_correo: string;
}
