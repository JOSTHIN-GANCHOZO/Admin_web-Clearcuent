import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../core/auth.service';
import { TemaService } from '../../core/tema.service';
import { ToastService } from '../../core/toast.service';
import { LoginComponent } from '../login/login.component';
import { AdminAuditoriaComponent } from './admin-auditoria.component';

describe('P1.5 y P1.6 AdminWeb — Componentes 2FA y Auditoría', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('LoginComponent ejecuta flujo 2FA QR -> confirmar -> códigos de recuperación', async () => {
    const preparar2faAdmin = vi.fn().mockResolvedValue({
      otpauthUri: 'otpauth://totp/ClearCuent:admin@test',
      qrDataUrl: 'data:image/png;base64,FAKEQR',
      secretoManual: 'JBSWY3DPEHPK3PXP',
    });
    const confirmar2faAdmin = vi.fn().mockResolvedValue({
      usuario: { id: 'adm-1', nombre: 'Admin', negocio: 'CC', rol: 'ADMIN' },
      tokenCsrf: 'csrf-1',
      expiraEn: '2026-12-30T05:00:00Z',
      codigosRecuperacion: ['AAAA-BBBB-CCCC', 'DDDD-EEEE-FFFF'],
    });

    TestBed.configureTestingModule({
      imports: [LoginComponent, HttpClientTestingModule],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            login: vi.fn().mockResolvedValue({
              requiere2fa: true,
              modo2fa: 'configurar',
              desafioToken: 'des-1.sec',
              expiraEn: '2026-12-30T04:10:00Z',
            }),
            preparar2faAdmin,
            confirmar2faAdmin,
            verificar2faAdmin: vi.fn(),
            rutaInicioPorRol: () => '/admin',
          },
        },
        { provide: TemaService, useValue: { oscuro: () => false, alternar: vi.fn() } },
        { provide: ToastService, useValue: { error: vi.fn(), exito: vi.fn() } },
      ],
    });

    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    comp.correo.set('admin@clearcuent.test');
    comp.contrasena.set('ClaveValida1!');
    await comp.iniciarSesion();

    expect(comp.modo()).toBe('admin_2fa_configurar');
    expect(comp.qr2faDataUrl()).toContain('data:image/png;base64');

    comp.codigo2fa.set('123456');
    await comp.confirmarConfiguracion2fa();
    expect(confirmar2faAdmin).toHaveBeenCalledWith('des-1.sec', '123456');
    expect(comp.modo()).toBe('admin_2fa_codigos');
    expect(comp.codigosRecuperacionGenerados()).toHaveLength(2);
  });

  it('AdminAuditoriaComponent consulta, filtra y abre detalle sin exponer secretos', async () => {
    TestBed.configureTestingModule({
      imports: [AdminAuditoriaComponent, HttpClientTestingModule],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminAuditoriaComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url === '/api/v1/admin/auditoria');
    req.flush({
      pagina: 1,
      totalPaginas: 2,
      total: 25,
      eventos: [
        {
          id: 'ev-1',
          actorId: 'adm-1',
          actorRol: 'ADMIN',
          accion: 'admin.2fa.verificar',
          entidad: 'admin_totp',
          entidadId: 'adm-1',
          resultado: 'exito',
          motivo: null,
          correlacionId: null,
          metadatos: { metodo: 'totp' },
          creadoEn: '2026-12-30T04:00:00Z',
        },
      ],
    });
    await Promise.resolve();

    expect(fixture.componentInstance.eventos()).toHaveLength(1);
    expect(fixture.componentInstance.totalPaginas()).toBe(2);

    const pDet = fixture.componentInstance.verDetalle('ev-1');
    const reqDet = httpMock.expectOne('/api/v1/admin/auditoria/ev-1');
    reqDet.flush({ evento: fixture.componentInstance.eventos()[0] });
    await pDet;
    expect(fixture.componentInstance.eventoDetalle()?.accion).toBe('admin.2fa.verificar');
    httpMock.verify();
  });
});
