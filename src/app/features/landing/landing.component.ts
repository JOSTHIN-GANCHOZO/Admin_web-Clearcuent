import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { TemaBotonComponent } from '../../shared/tema-boton/tema-boton.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, TemaBotonComponent],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css',
})
export class LandingComponent implements AfterViewInit, OnDestroy {
  private readonly hostRef: ElementRef<HTMLElement> = inject(ElementRef);
  private observer: IntersectionObserver | null = null;

  readonly isScrolled = signal(false);
  readonly scrollProgress = signal(0);
  readonly pasoActivo = signal<1 | 2 | 3>(1);
  readonly faqAbierta = signal<number | null>(0);

  readonly heroParte1 = ['Cuentas', 'claras,'];
  readonly heroParte2 = ['cobros', 'a', 'tiempo'];
  readonly heroParte3 = ['—', 'incluso', 'sin', 'internet'];

  readonly beneficios = [
    {
      etiqueta: 'Offline-first',
      titulo: 'Funciona sin internet',
      detalle:
        'Registra clientes, ventas y abonos aunque no tengas señal. Se sincroniza al reconectar.',
      destacado: true,
    },
    {
      etiqueta: 'Cuotas exactas',
      titulo: 'Créditos en cuotas claros',
      detalle:
        'Divide ventas de 1 a 12 cuotas (semanal, quincenal o mensual) sin intereses ni enredos.',
      destacado: false,
    },
    {
      etiqueta: '1 toque',
      titulo: 'Cobros por WhatsApp',
      detalle:
        'Envía recordatorios y estados de cuenta con tus números de cuenta listos en un toque.',
      destacado: false,
    },
    {
      etiqueta: 'Sincronizado',
      titulo: 'App Móvil + Portal Web',
      detalle:
        'Lleva tu negocio en el bolsillo y administra desde la computadora cuando estés en tu local.',
      destacado: false,
    },
    {
      etiqueta: 'Control de riesgo',
      titulo: 'Semáforo de clientes',
      detalle:
        'Identifica al instante quién paga puntual, quién tiene atrasos y define límites de crédito.',
      destacado: false,
    },
    {
      etiqueta: 'Caja real',
      titulo: 'Comprobantes y egresos',
      detalle:
        'Genera comprobantes digitales de abonos y controla gastos e inversiones del día.',
      destacado: false,
    },
  ] as const;

  readonly plataformas = [
    {
      nombre: 'App Móvil (Android)',
      etiqueta: 'Gratis por ahora',
      resumen: 'Tu herramienta de campo y mostrador para vender y cobrar aunque no tengas internet.',
      destacado: true,
      cta: 'Crear cuenta gratis',
      funciones: [
        'Registra clientes, ventas al contado o a crédito (1 a 12 cuotas) sin conexión.',
        'Aplica abonos con cálculo automático de saldo, cuotas y estado.',
        'Genera comprobantes PDF (provisionales offline y definitivos al sincronizar).',
        'Envía recordatorios y estados de cuenta por WhatsApp en 1 toque.',
        'Registra egresos del día y recibe avisos locales de cuotas por vencer.',
      ],
    },
    {
      nombre: 'Portal Web',
      etiqueta: 'Gratis por ahora',
      resumen: 'Administra tu negocio desde la computadora con todo sincronizado al instante.',
      destacado: false,
      cta: 'Ingresar al Portal Web',
      funciones: [
        'Visualiza el resumen diario de cobros, ventas y cuotas por vencer en pantalla grande.',
        'Edita clientes, catálogo de productos, precios y egresos con mayor comodidad.',
        'Configura tus cuentas de cobro (hasta 5) y mensajes de recordatorio.',
        'Consulta el historial completo de abonos y comprobantes desde cualquier navegador.',
        'Mantiene tu información respaldada y sincronizada con tu celular.',
      ],
    },
  ] as const;

  readonly pruebasSociales = [
    {
      rubro: 'Tiendas y abarrotes',
      cita: 'Antes perdía horas buscando quién me debía en libretas. Ahora veo cada cuota al instante.',
      dato: 'Control diario al centavo',
    },
    {
      rubro: 'Ferreterías y repuestos',
      cita: 'Aunque se vaya la señal en el local, registro el abono y luego se sincroniza solo.',
      dato: '100% operativo offline',
    },
    {
      rubro: 'Boutiques y calzado',
      cita: 'El recordatorio por WhatsApp ya sale con mis cuentas bancarias y el saldo exacto.',
      dato: 'Cobros en 1 toque',
    },
  ] as const;

  readonly problemas = [
    'Cuadernos rotos, tachones o cuentas que no cuadran al final de la semana.',
    'Olvidar fechas de cobro y perder ventas por no saber cuánto debe cada cliente.',
    'Perder tiempo calculando saldos y escribiendo números de cuenta uno por uno.',
  ] as const;

  readonly pasos = [
    {
      numero: 1 as const,
      titulo: 'Crea tu cuenta en 1 minuto',
      detalle:
        'Regístrate con Google o con tu correo electrónico y agrega el nombre de tu negocio.',
      ejemplo: 'Sin tarjetas ni configuraciones complicadas.',
    },
    {
      numero: 2 as const,
      titulo: 'Registra ventas al contado o crédito',
      detalle:
        'Elige productos de tu catálogo, define pago inicial y el calendario automático de cuotas.',
      ejemplo: 'Ej. $120,00 en 4 cuotas quincenales de $30,00.',
    },
    {
      numero: 3 as const,
      titulo: 'Cobra puntual y mira tu saldo real',
      detalle:
        'Recibe avisos de cuotas por vencer, envía el detalle por WhatsApp y registra cada abono.',
      ejemplo: 'El saldo y el estado de cada cuota se recalculan solos.',
    },
  ] as const;

  readonly faqs = [
    {
      pregunta: '¿ClearCuent funciona si se va el internet?',
      respuesta:
        'Sí. La app móvil guarda tus registros localmente de forma cifrada y los sincroniza automáticamente con tu cuenta cuando vuelve la conexión.',
    },
    {
      pregunta: '¿Mis clientes tienen que descargar alguna aplicación?',
      respuesta:
        'No. Solo tú usas ClearCuent. Tus clientes reciben sus recordatorios, estados de cuenta y comprobantes directamente por WhatsApp.',
    },
    {
      pregunta: '¿Puedo usar mi cuenta en el celular y en la computadora?',
      respuesta:
        'Sí. Tus clientes, catálogo, ventas, cuotas y abonos se mantienen sincronizados entre la app móvil y el Portal Web.',
    },
    {
      pregunta: '¿Tiene algún costo empezar a usar ClearCuent?',
      respuesta:
        'Puedes crear tu cuenta gratis y empezar a registrar tus ventas y cobros hoy mismo.',
    },
  ] as const;

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const scrollY = window.scrollY || 0;
    this.isScrolled.set(scrollY > 24);
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    this.scrollProgress.set(maxScroll > 0 ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0);
  }

  ngAfterViewInit(): void {
    const targets = Array.from(
      this.hostRef.nativeElement.querySelectorAll('[data-reveal]'),
    ) as HTMLElement[];
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-in'));
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle('is-in', entry.isIntersecting);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' },
    );

    targets.forEach((el) => this.observer?.observe(el));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  onCardMove(evento: PointerEvent): void {
    const card = evento.currentTarget as HTMLElement | null;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${evento.clientX - rect.left}px`);
    card.style.setProperty('--my', `${evento.clientY - rect.top}px`);
  }

  alternarFaq(indice: number): void {
    this.faqAbierta.update((actual) => (actual === indice ? null : indice));
  }

  irASeccion(id: string, evento: Event): void {
    evento.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
