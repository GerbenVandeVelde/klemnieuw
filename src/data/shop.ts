import bierData from './bieren.json';
import productData from './products.json';

export const bieren = bierData;

export interface Product {
  slug: string;
  naam: string;
  groep: string;
  extra?: string;
  beeld?: string;
  kleur?: string;
  inkt?: string;
  varianten: { naam: string; prijs: number }[];
}
export const products: Product[] = productData;

export const euro = (n: number) => '€ ' + n.toFixed(2).replace('.', ',');
export const product = (slug: string) => products.find((p) => p.slug === slug)!;
