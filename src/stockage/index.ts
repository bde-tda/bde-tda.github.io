import type { OutilsDemo, Stockage } from './contrat.ts'
import { casierDuNavigateur, creerStockageDemo, estLaCleDemo } from './demo/stockageDemo.ts'

/*
 * Le seul endroit qui choisit le stockage. À l'étape 8, on branche Supabase ici
 * et on met `outilsDemo` à null : le bandeau et les outils de démo disparaissent.
 */
const demo = creerStockageDemo(casierDuNavigateur(), new URL(import.meta.env.BASE_URL, location.href).href)

// Deux fenêtres du même navigateur (élève et BDE) se mettent à jour ensemble.
window.addEventListener('storage', (e) => {
  if (estLaCleDemo(e.key)) demo.relire()
})

export const stockage: Stockage = demo
export const outilsDemo: OutilsDemo | null = demo.demo
