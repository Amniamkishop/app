"use client";

import PhoneNumberInput from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import ru from "react-phone-number-input/locale/ru.json";
import { IoChevronDown } from "react-icons/io5";

function CountryArrow() {
  return <IoChevronDown className="pointer-events-none size-3 shrink-0 text-muted-foreground" aria-hidden="true" />;
}

export function PhoneInput({ id, value, onChange, disabled }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <PhoneNumberInput
      id={id}
      name="phone"
      autoComplete="tel"
      defaultCountry="MD"
      international
      countryCallingCodeEditable={false}
      flags={flags}
      labels={ru}
      countryOptionsOrder={["MD", "RO", "UA", "RU", "..."]}
      countrySelectProps={{ "aria-label": "Страна телефонного номера", arrowComponent: CountryArrow }}
      value={value || undefined}
      onChange={(next) => onChange(next ?? "")}
      disabled={disabled}
      placeholder="+373 60 123 456"
      maxLength={40}
      numberInputProps={{ className: "min-w-0 flex-1 bg-transparent py-3 pr-4 pl-3 text-base text-foreground outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed" }}
      className="mt-2 flex min-w-0 items-center rounded-2xl border border-border bg-background/70 transition focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 has-[:disabled]:opacity-60 [&_.PhoneInputCountry]:relative [&_.PhoneInputCountry]:ml-3 [&_.PhoneInputCountry]:flex [&_.PhoneInputCountry]:shrink-0 [&_.PhoneInputCountry]:items-center [&_.PhoneInputCountry]:gap-2 [&_.PhoneInputCountry]:self-stretch [&_.PhoneInputCountry]:border-r [&_.PhoneInputCountry]:border-border [&_.PhoneInputCountry]:pr-3 [&_.PhoneInputCountrySelect]:absolute [&_.PhoneInputCountrySelect]:inset-0 [&_.PhoneInputCountrySelect]:z-10 [&_.PhoneInputCountrySelect]:h-full [&_.PhoneInputCountrySelect]:w-full [&_.PhoneInputCountrySelect]:cursor-pointer [&_.PhoneInputCountrySelect]:opacity-0 [&_.PhoneInputCountrySelect:disabled]:cursor-not-allowed [&_.PhoneInputCountrySelect_option]:bg-popover [&_.PhoneInputCountrySelect_option]:text-popover-foreground [&_.PhoneInputCountryIcon]:w-6 [&_.PhoneInputCountryIcon]:overflow-hidden [&_.PhoneInputCountryIcon]:rounded-sm [&_.PhoneInputCountryIcon_svg]:block [&_.PhoneInputCountryIcon_svg]:h-4 [&_.PhoneInputCountryIcon_svg]:w-6 motion-reduce:transition-none"
    />
  );
}
