// När det som händer i svaret händer, i millisekunder från att svaret kom. Servern, surfplattan, mobilen och lamporna
// använder samma tider, så att siffrorna, ljuden och ljuset håller ihop.
export const DIGITS = [500, 1000, 1800, 2800]; // årets fyra siffror stannar en i taget. Den tredje säger vilket årtionde det är
export const VERDICT_MS = 3300; // rätt eller fel
export const LOST_MS = 3900; // det som var olåst faller
export const CHOICE_MS = 4300; // laget kan välja mellan att fortsätta och låsa
export const NEXT_AFTER_MS = 6500; // surfplattans knapp går vidare tidigast nu
export const RUSH_AFTER_MS = 6000; // de som väntar får hetsa tidigast så här länge efter att låten började
