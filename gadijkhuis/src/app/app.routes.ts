import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: "",
        loadComponent: () => import('./features/pages/home/home.page').then(m => m.HomePage),
        pathMatch: "prefix",
    }
];
