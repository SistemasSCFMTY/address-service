/** One settlement (colonia) as callers see it. */
export type AddressDto = {
  codigoPostal: string;
  colonia: string;
  tipoAsentamiento: string;
  zona: string;
  municipio: string;
  /** Null when the catalogue has no city for the settlement. */
  ciudad: string | null;
  estado: string;
  /** INEGI state code, "01" to "32". */
  claveEstado: string;
};

/** One page of search results. */
export type AddressPageDto = {
  resultados: AddressDto[];
  /** Rows matching the filters, across every page. */
  total: number;
  limite: number;
  desplazamiento: number;
};
