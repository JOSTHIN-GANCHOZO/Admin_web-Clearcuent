import { Routes } from '@angular/router';

import { autenticadoGuard, inicioPorDefectoGuard, invitadoGuard, rolGuard } from './core/role.guard';
import { AdminAuditoriaComponent } from './features/admin/admin-auditoria.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard.component';
import { AdminSolicitudesComponent } from './features/admin/admin-solicitudes.component';
import { CatalogoComponent } from './features/catalogo/catalogo.component';
import { ClientesWebComponent } from './features/clientes/clientes-web.component';
import { ConfiguracionWebComponent } from './features/configuracion/configuracion-web.component';
import { CuentaWebComponent } from './features/cuenta/cuenta-web.component';
import { EgresosWebComponent } from './features/egresos/egresos-web.component';
import { LandingComponent } from './features/landing/landing.component';
import { LoginComponent } from './features/login/login.component';
import { PanelComercioComponent } from './features/panel/panel-comercio.component';
import { SolicitudesWebComponent } from './features/solicitudes/solicitudes-web.component';
import { VentasWebComponent } from './features/ventas/ventas-web.component';
import { PortalShellComponent } from './layout/portal-shell.component';

export const routes: Routes = [
  {
    path: 'inicio',
    component: LandingComponent,
    canActivate: [invitadoGuard],
  },
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [invitadoGuard],
  },
  {
    path: '',
    component: PortalShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [inicioPorDefectoGuard],
        component: PanelComercioComponent,
      },
      {
        path: 'panel',
        component: PanelComercioComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'catalogo',
        component: CatalogoComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'clientes',
        component: ClientesWebComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'ventas',
        component: VentasWebComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'egresos',
        component: EgresosWebComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'configuracion',
        component: ConfiguracionWebComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'solicitudes',
        component: SolicitudesWebComponent,
        canActivate: [rolGuard('MERCHANT')],
      },
      {
        path: 'admin',
        component: AdminDashboardComponent,
        canActivate: [rolGuard('ADMIN')],
      },
      {
        path: 'admin/solicitudes',
        component: AdminSolicitudesComponent,
        canActivate: [rolGuard('ADMIN')],
      },
      {
        path: 'admin/auditoria',
        component: AdminAuditoriaComponent,
        canActivate: [rolGuard('ADMIN')],
      },
      {
        path: 'cuenta',
        component: CuentaWebComponent,
        canActivate: [autenticadoGuard],
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
