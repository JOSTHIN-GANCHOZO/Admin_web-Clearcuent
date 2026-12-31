import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import type { PaginacionListaWeb } from '../../core/comercio.service';
import { ControlOperacionesService } from '../../core/control-operaciones.service';
import { ProductoCatalogo, ProductoCrearPayload } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';
import { CatalogoService } from './catalogo.service';

const MAX_BYTES_IMAGEN = 2 * 1024 * 1024;
const PRECIO_REGEX = /^\d+([.,]\d{1,2})?$/;
const ENTERO_REGEX = /^\d+$/;
type MimeImagenPermitido = 'image/jpeg' | 'image/png' | 'image/webp';
const MIMES_PERMITIDOS = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);

@Component({
  selector: 'app-catalogo',
  standalone: true,
  imports: [FormsModule, CargaPantallaComponent, ConfirmacionModalComponent],
  templateUrl: './catalogo.component.html',
  styleUrl: './catalogo.component.css',
})
export class CatalogoComponent implements OnInit {
  private readonly catalogoService = inject(CatalogoService);
  private readonly controlService = inject(ControlOperacionesService);
  private readonly toastService = inject(ToastService);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authService = inject(AuthService);

  readonly productos = signal<ProductoCatalogo[]>([]);
  readonly paginacion = signal<PaginacionListaWeb>({
    pagina: 1,
    limite: 50,
    totalRegistros: 0,
    totalPaginas: 0,
  });
  readonly paginaActual = signal(1);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly busqueda = signal('');
  readonly filtroEstado = signal<'todos' | 'activos' | 'inactivos'>('todos');

  readonly modalProductoAbierto = signal(false);
  readonly productoEditando = signal<ProductoCatalogo | null>(null);
  readonly guardandoProducto = signal(false);
  readonly formError = signal<string | null>(null);

  readonly formCodigo = signal('');
  readonly formNombre = signal('');
  readonly formPrecioDolares = signal('');
  readonly formPrecioCostoDolares = signal('');
  readonly formCategoria = signal('');
  readonly formActivo = signal(true);
  readonly formControlarStock = signal(false);
  readonly formStock = signal('0');
  readonly formStockMinimo = signal('');
  readonly formImagenArchivo = signal<{
    mimeType: MimeImagenPermitido;
    dataUrl: string;
    nombre: string;
  } | null>(null);
  readonly formImagenError = signal<string | null>(null);
  readonly codigoTocado = signal(false);
  readonly nombreTocado = signal(false);
  readonly precioTocado = signal(false);
  readonly precioCostoTocado = signal(false);
  readonly categoriaTocada = signal(false);
  readonly stockTocado = signal(false);
  readonly stockMinimoTocado = signal(false);

  readonly productoReponer = signal<ProductoCatalogo | null>(null);
  readonly cantidadReponer = signal('1');
  readonly reponiendo = signal(false);
  readonly imagenAmpliada = signal<{ nombre: string; url: string } | null>(null);

  readonly modalImportarAbierto = signal(false);
  readonly importando = signal(false);
  readonly csvTexto = signal(
    'nombre,precio,categoria\nArroz 1kg,1.50,Abarrotes\nAceite 900ml,3.25,Abarrotes',
  );

  readonly productoAEliminar = signal<ProductoCatalogo | null>(null);
  readonly eliminando = signal(false);
  readonly subiendoImagenId = signal<string | null>(null);
  readonly duplicadoDetectado = signal<{
    coincidencias: ProductoCatalogo[];
    precioNuevoCentavos: number;
  } | null>(null);
  readonly confirmacion = signal<{
    titulo: string;
    mensaje: string;
    textoConfirmar: string;
    peligroso: boolean;
    accion: () => Promise<void>;
  } | null>(null);
  readonly procesandoConfirmacion = signal(false);

  readonly errorCodigo = computed(() => {
    if (!this.codigoTocado()) return null;
    if (this.formCodigo().trim().length > 60) return 'El código no puede superar los 60 caracteres.';
    return null;
  });

  readonly errorNombre = computed(() => {
    if (!this.nombreTocado()) return null;
    const limpio = this.formNombre().trim();
    if (!limpio) return 'El nombre del producto es obligatorio.';
    if (limpio.length > 120) return 'Máximo 120 caracteres.';
    return null;
  });

  readonly errorPrecio = computed(() => {
    if (!this.precioTocado()) return null;
    const texto = this.formPrecioDolares().trim();
    if (!texto) return 'El precio es obligatorio.';
    if (!PRECIO_REGEX.test(texto)) return 'Usa un número válido con hasta 2 decimales (ej. 2.50).';
    const centavos = Math.round(Number(texto.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(centavos) || centavos <= 0) {
      return 'El precio debe ser mayor a $0.00.';
    }
    return null;
  });

  readonly errorPrecioCosto = computed(() => {
    if (!this.precioCostoTocado()) return null;
    const texto = this.formPrecioCostoDolares().trim();
    if (!texto) return null;
    if (!PRECIO_REGEX.test(texto)) return 'Usa un número válido con hasta 2 decimales (ej. 1.75).';
    const centavos = Math.round(Number(texto.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(centavos) || centavos < 0) {
      return 'El precio de importe no puede ser negativo.';
    }
    return null;
  });

  readonly errorCategoria = computed(() => {
    if (!this.categoriaTocada()) return null;
    if (this.formCategoria().trim().length > 80) {
      return 'La categoría no puede superar los 80 caracteres.';
    }
    return null;
  });

  readonly errorStock = computed(() => {
    if (!this.formControlarStock() || !this.stockTocado()) return null;
    const texto = String(this.formStock() ?? '').trim();
    if (!ENTERO_REGEX.test(texto)) return 'Ingresa un número entero mayor o igual a 0.';
    return null;
  });

  readonly errorStockMinimo = computed(() => {
    if (!this.formControlarStock() || !this.stockMinimoTocado()) return null;
    const texto = String(this.formStockMinimo() ?? '').trim();
    if (!texto) return null;
    if (!ENTERO_REGEX.test(texto)) return 'Ingresa un número entero mayor o igual a 0.';
    return null;
  });

  readonly margenFormulario = computed(() => {
    const ventaTxt = this.formPrecioDolares().trim();
    const costoTxt = this.formPrecioCostoDolares().trim();
    if (!PRECIO_REGEX.test(ventaTxt) || !PRECIO_REGEX.test(costoTxt)) return null;
    const venta = Math.round(Number(ventaTxt.replace(',', '.')) * 100);
    const costo = Math.round(Number(costoTxt.replace(',', '.')) * 100);
    if (venta <= 0 || costo < 0) return null;
    const ganancia = venta - costo;
    const porcentaje = Math.round((ganancia / venta) * 100);
    return { ganancia, porcentaje };
  });

  readonly formularioProductoValido = computed(() => {
    const codigo = this.formCodigo().trim();
    const nombre = this.formNombre().trim();
    const precioTxt = this.formPrecioDolares().trim();
    const costoTxt = this.formPrecioCostoDolares().trim();
    const cat = this.formCategoria().trim();
    if (codigo.length > 60) return false;
    if (!nombre || nombre.length > 120) return false;
    if (!PRECIO_REGEX.test(precioTxt)) return false;
    const centavos = Math.round(Number(precioTxt.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(centavos) || centavos <= 0) return false;
    if (costoTxt) {
      if (!PRECIO_REGEX.test(costoTxt)) return false;
      const costoCentavos = Math.round(Number(costoTxt.replace(',', '.')) * 100);
      if (!Number.isSafeInteger(costoCentavos) || costoCentavos < 0) return false;
    }
    if (cat.length > 80) return false;
    if (this.formControlarStock()) {
      if (!ENTERO_REGEX.test(String(this.formStock() ?? '').trim())) return false;
      const minTxt = String(this.formStockMinimo() ?? '').trim();
      if (minTxt && !ENTERO_REGEX.test(minTxt)) return false;
    }
    return true;
  });

  readonly csvAnalisis = computed(() => {
    const lineas = this.csvTexto()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const validos: ProductoCrearPayload[] = [];
    const errores: string[] = [];

    for (let i = 0; i < lineas.length; i += 1) {
      const partes = lineas[i].split(',').map((p) => p.trim());
      if (i === 0 && partes[0]?.toLowerCase() === 'nombre') {
        continue;
      }
      const nombre = partes[0] ?? '';
      const precioStr = partes[1] ?? '';
      const categoria = partes[2] || null;
      const centavos = PRECIO_REGEX.test(precioStr)
        ? Math.round(Number(precioStr.replace(',', '.')) * 100)
        : 0;

      if (!nombre || nombre.length > 120) {
        errores.push(`Fila ${i + 1}: nombre obligatorio (máx. 120 caracteres).`);
        continue;
      }
      if (!Number.isSafeInteger(centavos) || centavos <= 0) {
        errores.push(`Fila ${i + 1}: precio inválido ("${precioStr || 'vacío'}").`);
        continue;
      }
      if (categoria && categoria.length > 80) {
        errores.push(`Fila ${i + 1}: categoría supera 80 caracteres.`);
        continue;
      }
      validos.push({ nombre, precio: centavos, categoria });
    }

    if (validos.length > 500) {
      errores.push('Puedes importar como máximo 500 productos por lote.');
    }

    return { validos, errores };
  });

  readonly productosFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.productos().filter((p) => {
      if (estado === 'activos' && !p.activo) return false;
      if (estado === 'inactivos' && p.activo) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.codigo ?? '').toLowerCase().includes(q) ||
        (p.categoria ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly resumen = computed(() => {
    const lista = this.productos();
    const activos = lista.filter((p) => p.activo).length;
    const conImagen = lista.filter((p) => Boolean(p.imagen_url)).length;
    const stockBajo = lista.filter(
      (p) =>
        p.stock !== null &&
        (p.stock === 0 || (p.stock_minimo !== null && p.stock <= p.stock_minimo)),
    ).length;
    return {
      total: lista.length,
      activos,
      inactivos: lista.length - activos,
      conImagen,
      stockBajo,
    };
  });

  async ngOnInit(): Promise<void> {
    this.refrescoVivo.registrar(this.destroyRef, async () => {
      if (this.modalProductoAbierto()) return;
      const resp = await this.catalogoService.listarPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.productos.set(resp.productos);
      this.paginacion.set(resp.paginacion);
    });
    await this.cargarProductos();
  }

  async irAPagina(pagina: number): Promise<void> {
    this.paginaActual.set(Math.max(1, pagina));
    await this.cargarProductos();
  }

  async cargarProductos(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const resp = await this.catalogoService.listarPaginado({
        pagina: this.paginaActual(),
        limite: 50,
      });
      this.productos.set(resp.productos);
      this.paginacion.set(resp.paginacion);
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo cargar el catálogo.'));
    } finally {
      this.cargando.set(false);
    }
  }

  formatearPrecio(centavos: number): string {
    return `$${(Number(centavos) / 100).toFixed(2)}`;
  }

  abrirNuevoProducto(): void {
    this.productoEditando.set(null);
    this.formCodigo.set('');
    this.formNombre.set('');
    this.formPrecioDolares.set('');
    this.formPrecioCostoDolares.set('');
    this.formCategoria.set('');
    this.formActivo.set(true);
    this.formControlarStock.set(false);
    this.formStock.set('0');
    this.formStockMinimo.set('');
    this.codigoTocado.set(false);
    this.nombreTocado.set(false);
    this.precioTocado.set(false);
    this.precioCostoTocado.set(false);
    this.categoriaTocada.set(false);
    this.stockTocado.set(false);
    this.stockMinimoTocado.set(false);
    this.formImagenArchivo.set(null);
    this.formImagenError.set(null);
    this.formError.set(null);
    this.duplicadoDetectado.set(null);
    this.modalProductoAbierto.set(true);
  }

  abrirEditarProducto(producto: ProductoCatalogo): void {
    this.duplicadoDetectado.set(null);
    this.productoEditando.set(producto);
    this.formCodigo.set(producto.codigo ?? '');
    this.formNombre.set(producto.nombre);
    this.formPrecioDolares.set((Number(producto.precio) / 100).toFixed(2));
    this.formPrecioCostoDolares.set(
      producto.precio_costo !== null && producto.precio_costo !== undefined
        ? (Number(producto.precio_costo) / 100).toFixed(2)
        : '',
    );
    this.formCategoria.set(producto.categoria ?? '');
    this.formActivo.set(producto.activo);
    this.formControlarStock.set(producto.stock !== null);
    this.formStock.set(producto.stock !== null ? String(producto.stock) : '0');
    this.formStockMinimo.set(producto.stock_minimo !== null ? String(producto.stock_minimo) : '');
    this.codigoTocado.set(false);
    this.nombreTocado.set(false);
    this.precioTocado.set(false);
    this.precioCostoTocado.set(false);
    this.categoriaTocada.set(false);
    this.stockTocado.set(false);
    this.stockMinimoTocado.set(false);
    this.formImagenArchivo.set(null);
    this.formImagenError.set(null);
    this.formError.set(null);
    this.modalProductoAbierto.set(true);
  }

  cerrarModalProducto(): void {
    if (this.guardandoProducto()) return;
    this.duplicadoDetectado.set(null);
    this.modalProductoAbierto.set(false);
  }

  private normalizarNombre(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  alCambiarNombreOPrecio(): void {
    if (this.duplicadoDetectado()) {
      this.duplicadoDetectado.set(null);
    }
  }

  editarProductoExistente(existente: ProductoCatalogo): void {
    this.productoEditando.set(existente);
    if (!this.formCategoria().trim() && existente.categoria) {
      this.formCategoria.set(existente.categoria);
    }
    if (!this.formControlarStock() && existente.stock !== null) {
      this.formControlarStock.set(true);
      this.formStock.set(String(existente.stock));
      this.formStockMinimo.set(existente.stock_minimo !== null ? String(existente.stock_minimo) : '');
    }
    this.duplicadoDetectado.set(null);
    this.toastService.exito(`Editando "${existente.nombre}". Revisa los datos y guarda los cambios.`, 'Catálogo');
  }

  continuarCrearDuplicado(): void {
    this.duplicadoDetectado.set(null);
    const nombre = this.formNombre().trim();
    const precioTxt = this.formPrecioDolares().trim();
    this.confirmacion.set({
      titulo: 'Confirmar nuevo producto',
      mensaje: `¿Agregar "${nombre}" al catálogo por $${precioTxt}?`,
      textoConfirmar: 'Sí, agregar',
      peligroso: false,
      accion: () => this.ejecutarGuardarProducto(),
    });
  }

  async guardarProducto(): Promise<void> {
    this.codigoTocado.set(true);
    this.nombreTocado.set(true);
    this.precioTocado.set(true);
    this.precioCostoTocado.set(true);
    this.categoriaTocada.set(true);
    this.stockTocado.set(true);
    this.stockMinimoTocado.set(true);
    this.formError.set(null);

    if (!this.formularioProductoValido()) {
      return;
    }

    const nombre = this.formNombre().trim();
    const precioTxt = this.formPrecioDolares().trim();
    const editando = this.productoEditando();
    if (!editando) {
      const clave = this.normalizarNombre(nombre);
      const coincidencias = this.productos().filter((p) => this.normalizarNombre(p.nombre) === clave);
      if (coincidencias.length > 0) {
        const precioCentavos = Math.round(Number(precioTxt.replace(',', '.')) * 100);
        this.duplicadoDetectado.set({
          coincidencias,
          precioNuevoCentavos: precioCentavos,
        });
        return;
      }
    }
    this.confirmacion.set({
      titulo: editando ? 'Confirmar edición' : 'Confirmar nuevo producto',
      mensaje: editando
        ? `¿Guardar los cambios de "${nombre}" por $${precioTxt}?`
        : `¿Agregar "${nombre}" al catálogo por $${precioTxt}?`,
      textoConfirmar: editando ? 'Sí, guardar' : 'Sí, agregar',
      peligroso: false,
      accion: () => this.ejecutarGuardarProducto(),
    });
  }

  private async ejecutarGuardarProducto(): Promise<void> {
    const codigo = this.formCodigo().trim() || null;
    const nombre = this.formNombre().trim();
    const precioCentavos = Math.round(Number(this.formPrecioDolares().trim().replace(',', '.')) * 100);
    const costoTxt = this.formPrecioCostoDolares().trim();
    const precio_costo = costoTxt ? Math.round(Number(costoTxt.replace(',', '.')) * 100) : null;
    const categoria = this.formCategoria().trim() || null;
    const stock = this.formControlarStock() ? Number(String(this.formStock() ?? '').trim()) : null;
    const stockMinimoTxt = String(this.formStockMinimo() ?? '').trim();
    const stock_minimo =
      this.formControlarStock() && stockMinimoTxt !== '' ? Number(stockMinimoTxt) : null;
    const imagenPendiente = this.formImagenArchivo();

    this.guardandoProducto.set(true);
    try {
      const editando = this.productoEditando();
      if (editando) {
        let actualizado = await this.catalogoService.editar(editando.id, {
          codigo,
          nombre,
          precio: precioCentavos,
          precio_costo,
          categoria,
          activo: this.formActivo(),
          stock,
          stock_minimo,
        });
        if (imagenPendiente) {
          try {
            actualizado = await this.catalogoService.subirImagen(
              actualizado.id,
              imagenPendiente.mimeType,
              imagenPendiente.dataUrl,
            );
          } catch (errImg) {
            this.productos.update((lista) =>
              lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
            );
            this.modalProductoAbierto.set(false);
            this.toastService.exito(
              `Producto "${actualizado.nombre}" actualizado, pero no se pudo subir la imagen: ${this.extraerMensajeError(errImg, 'error al subir')}`,
              'Catálogo',
            );
            return;
          }
        }
        this.productos.update((lista) =>
          lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
        );
        this.toastService.exito(`Producto "${actualizado.nombre}" actualizado.`, 'Catálogo');
      } else {
        let creado = await this.catalogoService.crear({
          codigo,
          nombre,
          precio: precioCentavos,
          precio_costo,
          categoria,
          stock,
          stock_minimo,
        });
        this.productos.update((lista) => [creado, ...lista]);
        if (imagenPendiente) {
          try {
            creado = await this.catalogoService.subirImagen(
              creado.id,
              imagenPendiente.mimeType,
              imagenPendiente.dataUrl,
            );
            this.productos.update((lista) =>
              lista.map((p) => (p.id === creado.id ? creado : p)),
            );
          } catch (errImg) {
            this.modalProductoAbierto.set(false);
            this.toastService.exito(
              `Producto "${creado.nombre}" creado, pero no se pudo subir la imagen: ${this.extraerMensajeError(errImg, 'error al subir')}`,
              'Catálogo',
            );
            return;
          }
        }
        this.toastService.exito(`Producto "${creado.nombre}" agregado al catálogo.`, 'Catálogo');
      }
      this.modalProductoAbierto.set(false);
    } catch (err) {
      this.formError.set(this.extraerMensajeError(err, 'No se pudo guardar el producto.'));
      if (err instanceof HttpErrorResponse && err.status === 409) {
        void this.controlService.cargarEstado();
      }
    } finally {
      this.guardandoProducto.set(false);
    }
  }

  estadoStock(producto: ProductoCatalogo): 'sin_control' | 'agotado' | 'bajo' | 'normal' {
    if (producto.stock === null) return 'sin_control';
    if (producto.stock <= 0) return 'agotado';
    if (producto.stock_minimo !== null && producto.stock <= producto.stock_minimo) return 'bajo';
    return 'normal';
  }

  abrirReponer(producto: ProductoCatalogo): void {
    this.productoReponer.set(producto);
    this.cantidadReponer.set('1');
    this.error.set(null);
  }

  cerrarReponer(): void {
    if (this.reponiendo()) return;
    this.productoReponer.set(null);
  }

  abrirImagenAmpliada(nombre: string, url: string): void {
    this.imagenAmpliada.set({ nombre, url });
  }

  cerrarImagenAmpliada(): void {
    this.imagenAmpliada.set(null);
  }

  async confirmarReponer(): Promise<void> {
    const producto = this.productoReponer();
    if (!producto) return;
    const cantidad = Number(String(this.cantidadReponer() ?? '').trim());
    if (!Number.isInteger(cantidad) || cantidad <= 0) return;

    this.reponiendo.set(true);
    this.error.set(null);
    try {
      const nuevoStock = (producto.stock ?? 0) + cantidad;
      const actualizado = await this.catalogoService.editar(producto.id, { stock: nuevoStock });
      this.productos.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );
      this.toastService.exito(
        `Stock de "${actualizado.nombre}" actualizado a ${actualizado.stock ?? 0} unidades.`,
        'Stock repuesto',
      );
      this.productoReponer.set(null);
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo reponer el stock.'));
    } finally {
      this.reponiendo.set(false);
    }
  }

  alternarActivo(producto: ProductoCatalogo): void {
    this.confirmacion.set({
      titulo: producto.activo ? 'Desactivar producto' : 'Activar producto',
      mensaje: `¿Confirmas ${producto.activo ? 'desactivar' : 'activar'} "${producto.nombre}" en tu catálogo?`,
      textoConfirmar: producto.activo ? 'Sí, desactivar' : 'Sí, activar',
      peligroso: producto.activo,
      accion: () => this.ejecutarAlternarActivo(producto),
    });
  }

  private async ejecutarAlternarActivo(producto: ProductoCatalogo): Promise<void> {
    this.error.set(null);
    try {
      const actualizado = await this.catalogoService.editar(producto.id, {
        activo: !producto.activo,
      });
      this.productos.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );
      this.toastService.exito(
        `"${actualizado.nombre}" ahora está ${actualizado.activo ? 'activo' : 'inactivo'}.`,
        'Estado actualizado',
      );
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo cambiar el estado.'));
    }
  }

  solicitarEliminar(producto: ProductoCatalogo): void {
    this.error.set(null);
    this.productoAEliminar.set(producto);
  }

  cancelarEliminar(): void {
    if (this.eliminando()) return;
    this.productoAEliminar.set(null);
  }

  async confirmarEliminar(): Promise<void> {
    const producto = this.productoAEliminar();
    if (!producto) return;
    this.eliminando.set(true);
    this.error.set(null);
    try {
      await this.catalogoService.eliminar(producto.id);
      this.productos.update((lista) => lista.filter((p) => p.id !== producto.id));
      this.toastService.exito(`Producto "${producto.nombre}" eliminado.`, 'Catálogo');
      this.productoAEliminar.set(null);
    } catch (err) {
      this.productoAEliminar.set(null);
      if (err instanceof HttpErrorResponse && err.status === 409) {
        this.error.set(
          `"${producto.nombre}" tiene ventas registradas y no puede eliminarse. Puedes desactivarlo.`,
        );
        return;
      }
      this.error.set(this.extraerMensajeError(err, 'No se pudo eliminar el producto.'));
    } finally {
      this.eliminando.set(false);
    }
  }

  private async validarYLeerImagen(
    archivo: File,
  ): Promise<{ mimeType: MimeImagenPermitido; dataUrl: string; nombre: string }> {
    if (!MIMES_PERMITIDOS.has(archivo.type)) {
      throw new Error('Formato no permitido. Usa una imagen PNG, JPEG o WebP.');
    }
    if (archivo.size > MAX_BYTES_IMAGEN) {
      throw new Error('La imagen supera el máximo permitido de 2 MB.');
    }
    const dataUrl = await this.leerArchivoComoDataUrl(archivo);
    return {
      mimeType: archivo.type as MimeImagenPermitido,
      dataUrl,
      nombre: archivo.name,
    };
  }

  async onSeleccionarImagenModal(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    this.formImagenError.set(null);
    try {
      const leida = await this.validarYLeerImagen(archivo);
      this.formImagenArchivo.set(leida);
    } catch (err) {
      this.formImagenError.set(
        err instanceof Error ? err.message : 'No se pudo cargar la imagen seleccionada.',
      );
    }
  }

  limpiarImagenModal(): void {
    this.formImagenArchivo.set(null);
    this.formImagenError.set(null);
  }

  async onSeleccionarImagen(producto: ProductoCatalogo, evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    this.error.set(null);
    this.subiendoImagenId.set(producto.id);
    try {
      const { mimeType, dataUrl } = await this.validarYLeerImagen(archivo);
      const actualizado = await this.catalogoService.subirImagen(
        producto.id,
        mimeType,
        dataUrl,
      );
      this.productos.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );
      this.toastService.exito(`Imagen de "${actualizado.nombre}" subida a Cloudflare R2.`, 'Imagen actualizada');
    } catch (err) {
      this.error.set(
        err instanceof Error && !('status' in err)
          ? err.message
          : this.extraerMensajeError(err, 'No se pudo subir la imagen.'),
      );
    } finally {
      this.subiendoImagenId.set(null);
    }
  }

  quitarImagen(producto: ProductoCatalogo): void {
    this.confirmacion.set({
      titulo: 'Quitar imagen',
      mensaje: `¿Confirmas eliminar la imagen referencial de "${producto.nombre}"?`,
      textoConfirmar: 'Sí, quitar',
      peligroso: true,
      accion: () => this.ejecutarQuitarImagen(producto),
    });
  }

  private async ejecutarQuitarImagen(producto: ProductoCatalogo): Promise<void> {
    this.error.set(null);
    this.subiendoImagenId.set(producto.id);
    try {
      const actualizado = await this.catalogoService.quitarImagen(producto.id);
      this.productos.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );
      this.toastService.exito(`Imagen de "${actualizado.nombre}" eliminada.`, 'Catálogo');
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo quitar la imagen.'));
    } finally {
      this.subiendoImagenId.set(null);
    }
  }

  abrirModalImportar(): void {
    this.formError.set(null);
    this.modalImportarAbierto.set(true);
  }

  cerrarModalImportar(): void {
    if (this.importando()) return;
    this.modalImportarAbierto.set(false);
  }

  async importarCsv(): Promise<void> {
    this.formError.set(null);

    const { validos, errores } = this.csvAnalisis();
    if (errores.length > 0 || validos.length === 0) {
      this.formError.set(errores[0] ?? 'Agrega al menos un producto válido para importar.');
      return;
    }

    this.confirmacion.set({
      titulo: 'Confirmar importación CSV',
      mensaje: `¿Confirmas importar ${validos.length} producto(s) a tu catálogo?`,
      textoConfirmar: 'Sí, importar',
      peligroso: false,
      accion: () => this.ejecutarImportarCsv(validos),
    });
  }

  private async ejecutarImportarCsv(validos: ProductoCrearPayload[]): Promise<void> {
    this.importando.set(true);
    try {
      const resp = await this.catalogoService.importar(validos);
      this.toastService.exito(`Se importaron ${resp.total_importados} producto(s) al catálogo.`, 'Importación completa');
      this.modalImportarAbierto.set(false);
      await this.cargarProductos();
    } catch (err) {
      this.formError.set(this.extraerMensajeError(err, 'No se pudo importar el catálogo.'));
      if (err instanceof HttpErrorResponse && err.status === 409) {
        void this.controlService.cargarEstado();
      }
    } finally {
      this.importando.set(false);
    }
  }

  async ejecutarConfirmacion(): Promise<void> {
    const actual = this.confirmacion();
    if (!actual) return;
    this.procesandoConfirmacion.set(true);
    try {
      await actual.accion();
    } finally {
      this.procesandoConfirmacion.set(false);
      this.confirmacion.set(null);
    }
  }

  cancelarConfirmacion(): void {
    if (this.procesandoConfirmacion()) return;
    this.confirmacion.set(null);
  }

  private leerArchivoComoDataUrl(archivo: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.readAsDataURL(archivo);
    });
  }

  private extraerMensajeError(err: unknown, respaldo: string): string {
    if (err instanceof HttpErrorResponse) {
      const detalles = err.error?.error?.detalles;
      if (Array.isArray(detalles) && detalles.length > 0 && typeof detalles[0]?.mensaje === 'string') {
        return detalles[0].mensaje;
      }
      const msg = err.error?.error?.mensaje;
      if (typeof msg === 'string' && msg.trim().length > 0) return msg;
    }
    return respaldo;
  }
}
