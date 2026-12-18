import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth.service';
import { ProductoCatalogo, ProductoCrearPayload } from '../../core/models';
import { RefrescoVivoService } from '../../core/refresco-vivo.service';
import { ToastService } from '../../core/toast.service';
import { CargaPantallaComponent } from '../../shared/carga-pantalla/carga-pantalla.component';
import { ConfirmacionModalComponent } from '../../shared/confirmacion-modal/confirmacion-modal.component';
import { CatalogoService } from './catalogo.service';

const MAX_BYTES_IMAGEN = 2 * 1024 * 1024;
const PRECIO_REGEX = /^\d+([.,]\d{1,2})?$/;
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
  private readonly toastService = inject(ToastService);
  private readonly refrescoVivo = inject(RefrescoVivoService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authService = inject(AuthService);

  readonly productos = signal<ProductoCatalogo[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly busqueda = signal('');
  readonly filtroEstado = signal<'todos' | 'activos' | 'inactivos'>('todos');

  readonly modalProductoAbierto = signal(false);
  readonly productoEditando = signal<ProductoCatalogo | null>(null);
  readonly guardandoProducto = signal(false);
  readonly formError = signal<string | null>(null);

  readonly formNombre = signal('');
  readonly formPrecioDolares = signal('');
  readonly formCategoria = signal('');
  readonly formActivo = signal(true);
  readonly nombreTocado = signal(false);
  readonly precioTocado = signal(false);
  readonly categoriaTocada = signal(false);

  readonly modalImportarAbierto = signal(false);
  readonly importando = signal(false);
  readonly csvTexto = signal(
    'nombre,precio,categoria\nArroz 1kg,1.50,Abarrotes\nAceite 900ml,3.25,Abarrotes',
  );

  readonly productoAEliminar = signal<ProductoCatalogo | null>(null);
  readonly eliminando = signal(false);
  readonly subiendoImagenId = signal<string | null>(null);
  readonly confirmacion = signal<{
    titulo: string;
    mensaje: string;
    textoConfirmar: string;
    peligroso: boolean;
    accion: () => Promise<void>;
  } | null>(null);
  readonly procesandoConfirmacion = signal(false);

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

  readonly errorCategoria = computed(() => {
    if (!this.categoriaTocada()) return null;
    if (this.formCategoria().trim().length > 80) {
      return 'La categoría no puede superar los 80 caracteres.';
    }
    return null;
  });

  readonly formularioProductoValido = computed(() => {
    const nombre = this.formNombre().trim();
    const precioTxt = this.formPrecioDolares().trim();
    const cat = this.formCategoria().trim();
    if (!nombre || nombre.length > 120) return false;
    if (!PRECIO_REGEX.test(precioTxt)) return false;
    const centavos = Math.round(Number(precioTxt.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(centavos) || centavos <= 0) return false;
    if (cat.length > 80) return false;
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
        (p.categoria ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly resumen = computed(() => {
    const lista = this.productos();
    const activos = lista.filter((p) => p.activo).length;
    const conImagen = lista.filter((p) => Boolean(p.imagen_url)).length;
    return {
      total: lista.length,
      activos,
      inactivos: lista.length - activos,
      conImagen,
    };
  });

  async ngOnInit(): Promise<void> {
    this.refrescoVivo.registrar(this.destroyRef, async () => {
      if (this.modalProductoAbierto()) return;
      this.productos.set(await this.catalogoService.listar());
    });
    await this.cargarProductos();
  }

  async cargarProductos(): Promise<void> {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const lista = await this.catalogoService.listar();
      this.productos.set(lista);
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
    this.formNombre.set('');
    this.formPrecioDolares.set('');
    this.formCategoria.set('');
    this.formActivo.set(true);
    this.nombreTocado.set(false);
    this.precioTocado.set(false);
    this.categoriaTocada.set(false);
    this.formError.set(null);
    this.modalProductoAbierto.set(true);
  }

  abrirEditarProducto(producto: ProductoCatalogo): void {
    this.productoEditando.set(producto);
    this.formNombre.set(producto.nombre);
    this.formPrecioDolares.set((Number(producto.precio) / 100).toFixed(2));
    this.formCategoria.set(producto.categoria ?? '');
    this.formActivo.set(producto.activo);
    this.nombreTocado.set(false);
    this.precioTocado.set(false);
    this.categoriaTocada.set(false);
    this.formError.set(null);
    this.modalProductoAbierto.set(true);
  }

  cerrarModalProducto(): void {
    if (this.guardandoProducto()) return;
    this.modalProductoAbierto.set(false);
  }

  async guardarProducto(): Promise<void> {
    this.nombreTocado.set(true);
    this.precioTocado.set(true);
    this.categoriaTocada.set(true);
    this.formError.set(null);

    if (!this.formularioProductoValido()) {
      return;
    }

    const nombre = this.formNombre().trim();
    const precioTxt = this.formPrecioDolares().trim();
    const editando = this.productoEditando();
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
    const nombre = this.formNombre().trim();
    const precioCentavos = Math.round(Number(this.formPrecioDolares().trim().replace(',', '.')) * 100);
    const categoria = this.formCategoria().trim() || null;

    this.guardandoProducto.set(true);
    try {
      const editando = this.productoEditando();
      if (editando) {
        const actualizado = await this.catalogoService.editar(editando.id, {
          nombre,
          precio: precioCentavos,
          categoria,
          activo: this.formActivo(),
        });
        this.productos.update((lista) =>
          lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
        );
        this.toastService.exito(`Producto "${actualizado.nombre}" actualizado.`, 'Catálogo');
      } else {
        const creado = await this.catalogoService.crear({
          nombre,
          precio: precioCentavos,
          categoria,
        });
        this.productos.update((lista) => [creado, ...lista]);
        this.toastService.exito(`Producto "${creado.nombre}" agregado al catálogo.`, 'Catálogo');
      }
      this.modalProductoAbierto.set(false);
    } catch (err) {
      this.formError.set(this.extraerMensajeError(err, 'No se pudo guardar el producto.'));
    } finally {
      this.guardandoProducto.set(false);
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

  async onSeleccionarImagen(producto: ProductoCatalogo, evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    this.error.set(null);

    if (!MIMES_PERMITIDOS.has(archivo.type)) {
      this.error.set('Formato no permitido. Usa una imagen PNG, JPEG o WebP.');
      return;
    }
    if (archivo.size > MAX_BYTES_IMAGEN) {
      this.error.set('La imagen supera el máximo permitido de 2 MB.');
      return;
    }

    this.subiendoImagenId.set(producto.id);
    try {
      const dataUrl = await this.leerArchivoComoDataUrl(archivo);
      const actualizado = await this.catalogoService.subirImagen(
        producto.id,
        archivo.type as MimeImagenPermitido,
        dataUrl,
      );
      this.productos.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );
      this.toastService.exito(`Imagen de "${actualizado.nombre}" subida a Cloudflare R2.`, 'Imagen actualizada');
    } catch (err) {
      this.error.set(this.extraerMensajeError(err, 'No se pudo subir la imagen.'));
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
