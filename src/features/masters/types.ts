/** The picker lists, as the server sends them (Mobile\MastersController). */

export type DropdownValue = {id: number; name: string; colour: string | null};

export type DropdownList = {
  /** Short id of the list: bt = business type, lt = legal type, sa = salutation, au = authority ... */
  code: string;
  title: string;
  group: string | null;
  is_upper_case: boolean;
  has_colour: boolean;
  values: DropdownValue[];
};

export type Dropdowns = {
  /** Changes whenever a list or value changes on the server. */
  version: string;
  lists: DropdownList[];
};

export type GeoZone = {code: string; name: string};

export type GeoState = {
  code: string;
  name: string;
  type: string | null;
  zone: string | null;
  is_active: boolean;
};

export type GeoRegion = {
  code: string;
  name: string;
  state_code: string | null;
  zone: string | null;
  has_lab: boolean;
};

export type GeoArea = {
  code: string;
  name: string;
  state_code: string | null;
  region_code: string | null;
};

export type GeoTerritory = {
  code: string;
  name: string;
  state_code: string | null;
  region_code: string | null;
  area_code: string | null;
  hq_name: string | null;
  hq_pin: string | null;
  area_class: string | null;
  manager_name: string | null;
};

type CodeName = {code: string | null; name: string | null};

/** A PIN code with the place it belongs to, for filling a form from the PIN. */
export type GeoPin = {
  /** null for a place that only India Post knows. */
  id: number | null;
  pin_code: string;
  locality: string | null;
  district: string | null;
  area_class: string | null;
  zone: string | null;
  state: CodeName;
  region: CodeName;
  area: CodeName;
  territory: CodeName;
  /** Whether the signed-in person may place a lead here (their Employee Master locations). */
  allowed?: boolean;
  /**
   * Who answered a single-PIN lookup: "geo" the Geo Master (the whole chain), or "post" India
   * Post, when the master does not hold the PIN yet (locality, state and zone only).
   */
  source?: 'geo' | 'post';
};
