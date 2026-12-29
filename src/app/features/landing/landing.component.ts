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
import {
  BENEFICIOS_REALES,
  COMPARATIVA_PLANES,
  FAQS_REALES,
  HERO_TEXTO,
  PASOS_REALES,
  PILARES_SEGURIDAD,
  PLANES_PREVIA,
  PLATAFORMAS_REALES,
  PROBLEMAS_SOLUCIONES,
  PUBLICO_OBJETIVO,
} from './landing.data';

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
  readonly periodoPrecio = signal<'mensual' | 'anual'>('mensual');
  readonly comparativaAbierta = signal(false);
  readonly faqAbierta = signal<number | null>(0);

  readonly hero = HERO_TEXTO;
  readonly publicoObjetivo = PUBLICO_OBJETIVO;
  readonly problemas = PROBLEMAS_SOLUCIONES;
  readonly beneficios = BENEFICIOS_REALES;
  readonly plataformas = PLATAFORMAS_REALES;
  readonly pasos = PASOS_REALES;
  readonly planes = PLANES_PREVIA;
  readonly comparativaPlanes = COMPARATIVA_PLANES;
  readonly seguridad = PILARES_SEGURIDAD;
  readonly faqs = FAQS_REALES;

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

  alternarComparativa(): void {
    this.comparativaAbierta.update((actual) => !actual);
  }

  irASeccion(id: string, evento: Event): void {
    evento.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
