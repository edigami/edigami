// Real public reference data (RFC 00002, decision 14, point 3): Washington
// cities, one ZIP code each, and the county's FIPS code (state 53 plus the
// county's three digits, US Census Bureau). Only street addresses stay fake.
//
// Frozen: the generator picks from this list by index, so editing, adding or
// reordering entries changes generated addresses. Append only, together with
// a fixture regeneration.

/** One Washington place: N401, N403 and the county code for N406. */
export interface WaPlace {
  /** N401. */
  readonly city: string;
  /** N403: a ZIP code in the city. */
  readonly zip: string;
  readonly county: string;
  /** Five-digit FIPS code: `53` and the county's three digits. */
  readonly countyFips: string;
}

export const waPlaces: readonly WaPlace[] = [
  { city: 'OLYMPIA', zip: '98501', county: 'Thurston', countyFips: '53067' },
  { city: 'SEATTLE', zip: '98101', county: 'King', countyFips: '53033' },
  { city: 'TACOMA', zip: '98402', county: 'Pierce', countyFips: '53053' },
  { city: 'SPOKANE', zip: '99201', county: 'Spokane', countyFips: '53063' },
  { city: 'VANCOUVER', zip: '98660', county: 'Clark', countyFips: '53011' },
  { city: 'BELLINGHAM', zip: '98225', county: 'Whatcom', countyFips: '53073' },
  { city: 'YAKIMA', zip: '98901', county: 'Yakima', countyFips: '53077' },
  { city: 'EVERETT', zip: '98201', county: 'Snohomish', countyFips: '53061' },
  { city: 'KENNEWICK', zip: '99336', county: 'Benton', countyFips: '53005' },
  { city: 'PASCO', zip: '99301', county: 'Franklin', countyFips: '53021' },
  { city: 'WENATCHEE', zip: '98801', county: 'Chelan', countyFips: '53007' },
  {
    city: 'WALLA WALLA',
    zip: '99362',
    county: 'Walla Walla',
    countyFips: '53071',
  },
  {
    city: 'PORT ANGELES',
    zip: '98362',
    county: 'Clallam',
    countyFips: '53009',
  },
  { city: 'BREMERTON', zip: '98337', county: 'Kitsap', countyFips: '53035' },
  { city: 'PULLMAN', zip: '99163', county: 'Whitman', countyFips: '53075' },
  {
    city: 'ELLENSBURG',
    zip: '98926',
    county: 'Kittitas',
    countyFips: '53037',
  },
  {
    city: 'MOUNT VERNON',
    zip: '98273',
    county: 'Skagit',
    countyFips: '53057',
  },
  { city: 'LONGVIEW', zip: '98632', county: 'Cowlitz', countyFips: '53015' },
  {
    city: 'ABERDEEN',
    zip: '98520',
    county: 'Grays Harbor',
    countyFips: '53027',
  },
  { city: 'MOSES LAKE', zip: '98837', county: 'Grant', countyFips: '53025' },
];
