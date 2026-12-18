// =========================================================
// Country information that no free API gives us without a key:
// plug types, voltage and currency code.
// Key = 2-letter country code (same code the geocoding API returns).
// Turkey uses plug types C and F, 230 V.
// =========================================================

const COUNTRY_INFO = {
  TR: { plugs: ["C", "F"], voltage: 230, currency: "TRY" },
  GB: { plugs: ["G"], voltage: 230, currency: "GBP" },
  IE: { plugs: ["G"], voltage: 230, currency: "EUR" },
  MT: { plugs: ["G"], voltage: 230, currency: "EUR" },
  CY: { plugs: ["G"], voltage: 230, currency: "EUR" },
  FR: { plugs: ["C", "E"], voltage: 230, currency: "EUR" },
  BE: { plugs: ["C", "E"], voltage: 230, currency: "EUR" },
  DE: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  NL: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  AT: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  ES: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  PT: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  IT: { plugs: ["C", "F", "L"], voltage: 230, currency: "EUR" },
  GR: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  FI: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  HR: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  BG: { plugs: ["C", "F"], voltage: 230, currency: "EUR" },
  CH: { plugs: ["C", "J"], voltage: 230, currency: "CHF" },
  DK: { plugs: ["C", "E", "F", "K"], voltage: 230, currency: "DKK" },
  SE: { plugs: ["C", "F"], voltage: 230, currency: "SEK" },
  NO: { plugs: ["C", "F"], voltage: 230, currency: "NOK" },
  IS: { plugs: ["C", "F"], voltage: 230, currency: "ISK" },
  PL: { plugs: ["C", "E"], voltage: 230, currency: "PLN" },
  CZ: { plugs: ["C", "E"], voltage: 230, currency: "CZK" },
  HU: { plugs: ["C", "F"], voltage: 230, currency: "HUF" },
  RO: { plugs: ["C", "F"], voltage: 230, currency: "RON" },
  RS: { plugs: ["C", "F"], voltage: 230, currency: "RSD" },
  GE: { plugs: ["C", "F"], voltage: 220, currency: "GEL" },
  AZ: { plugs: ["C", "F"], voltage: 220, currency: "AZN" },
  RU: { plugs: ["C", "F"], voltage: 230, currency: "RUB" },
  UA: { plugs: ["C", "F"], voltage: 230, currency: "UAH" },
  US: { plugs: ["A", "B"], voltage: 120, currency: "USD" },
  CA: { plugs: ["A", "B"], voltage: 120, currency: "CAD" },
  MX: { plugs: ["A", "B"], voltage: 127, currency: "MXN" },
  BR: { plugs: ["C", "N"], voltage: 220, currency: "BRL" },
  JP: { plugs: ["A", "B"], voltage: 100, currency: "JPY" },
  CN: { plugs: ["A", "C", "I"], voltage: 220, currency: "CNY" },
  HK: { plugs: ["G"], voltage: 220, currency: "HKD" },
  KR: { plugs: ["C", "F"], voltage: 220, currency: "KRW" },
  TH: { plugs: ["A", "B", "C", "O"], voltage: 230, currency: "THB" },
  SG: { plugs: ["G"], voltage: 230, currency: "SGD" },
  MY: { plugs: ["G"], voltage: 240, currency: "MYR" },
  ID: { plugs: ["C", "F"], voltage: 230, currency: "IDR" },
  PH: { plugs: ["A", "B", "C"], voltage: 220, currency: "PHP" },
  IN: { plugs: ["C", "D", "M"], voltage: 230, currency: "INR" },
  AE: { plugs: ["G"], voltage: 230, currency: "AED" },
  QA: { plugs: ["G"], voltage: 240, currency: "QAR" },
  SA: { plugs: ["G"], voltage: 230, currency: "SAR" },
  IL: { plugs: ["C", "H", "M"], voltage: 230, currency: "ILS" },
  EG: { plugs: ["C", "F"], voltage: 220, currency: "EGP" },
  MA: { plugs: ["C", "E"], voltage: 220, currency: "MAD" },
  ZA: { plugs: ["C", "D", "M", "N"], voltage: 230, currency: "ZAR" },
  AU: { plugs: ["I"], voltage: 230, currency: "AUD" },
  NZ: { plugs: ["I"], voltage: 230, currency: "NZD" },
};

// Turkish plugs (C / F) fit sockets of type C, E and F
function needsAdapter(plugs) {
  return !plugs.some((type) => ["C", "E", "F"].includes(type));
}
