/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** utilizatorul conectat (completat de src/middleware.ts doar pentru /cont și /admin) */
    user: { id: number; email: string; name: string; role: 'user' | 'admin'; createdAt: string } | null;
    /** antetul Cookie primit, ca paginile de admin să-l poată trimite mai departe la API */
    cookie: string | null;
  }
}
