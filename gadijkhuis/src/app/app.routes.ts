import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: "presentations",
        loadChildren: () => import('./features/presentation/presentation.routes').then(m => m.PRESENTATION_ROUTES),
    },
    {
        path: "",
        loadComponent: () => import('./features/pages/home/home.page').then(m => m.HomePage),
        pathMatch: "prefix",
    },
    {
        path: "privacy",
        loadComponent: () => import('./features/pages/privacy/privacy.page').then(m => m.PrivacyPage),
    }
];
