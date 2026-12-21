#!/bin/bash
# =============================================================================
#  fotolinjen-exportera-v1.sh
# -----------------------------------------------------------------------------
#  Lägger familjens foton ur Immich i spelets data, för Låtlinjen med foton.
#  Urvalet är en textfil med ett Immich-id per rad, och valfritt en plats:
#      2ded0782-458b-49b2-ba53-210fedd1b549
#      5a37f89a-19e8-48a4-9514-1ede8e6c16b1|Mormors hus
#  Rader som börjar med # hoppas över. Utan plats används orten i bildens EXIF.
#
#  Fotot tas ur Immichs förhandsvisning och sparas om med ffmpeg i containern
#  immich, högst 1600 punkter brett och utan EXIF. Filen får ett slumpat namn,
#  så att varken namnet eller filen säger när bilden togs. Året och platsen står
#  bara i kort.json, som servern läser och aldrig lämnar ut.
#
#  Immich läses, inget ändras där. Python behövs inte.
#
#  Lägen:
#    LAGE=exportera (standard)  visar urvalet; skriver med KOR=ja
#    LAGE=tillbaka              lägger tillbaka den förra exporten (KOR=ja)
#  Kopia före: en befintlig export flyttas till fotolinjen.bak-<datum>.
#
#  Körs som root på Unraid:
#    URVAL=/mnt/system_apps/appdata/boardgames/fotolinjen-urval.txt \
#      bash fotolinjen-exportera-v1.sh            # torrkörning
#    ... KOR=ja bash fotolinjen-exportera-v1.sh   # skriver
# =============================================================================
(
set -uo pipefail
POOL_APPDATA="${POOL_APPDATA:-/mnt/system_apps/appdata}"
DATA="$POOL_APPDATA/boardgames/data"
MAL="$DATA/fotolinjen"
URVAL="${URVAL:-$POOL_APPDATA/boardgames/fotolinjen-urval.txt}"
LAGE="${LAGE:-exportera}"
KOR="${KOR:-nej}"
DB="${IMMICH_DB:-immich-postgres}"
APP="${IMMICH_APP:-immich}"
NU="$(date +%Y%m%d-%H%M%S)"

say() { printf '%s\n' "$*"; }
fel() { printf 'FEL: %s\n' "$*" >&2; exit 1; }

# Orter som EXIF ger på engelska, på svenska.
svenska() {
  case "$1" in
    Gothenburg) echo "Göteborg" ;;
    Moscow) echo "Moskva" ;;
    Florence) echo "Florens" ;;
    Rome) echo "Rom" ;;
    Copenhagen) echo "Köpenhamn" ;;
    Lisbon) echo "Lissabon" ;;
    Vienna) echo "Wien" ;;
    Venice) echo "Venedig" ;;
    Paris\ [0-9]*) echo "Paris" ;;
    *) echo "$1" ;;
  esac
}
json() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
slumpnamn() { od -An -N8 -tx1 /dev/urandom | tr -d ' \n'; }

if [ "$LAGE" = "tillbaka" ]; then
  # shellcheck disable=SC2012 # katalognamnen är våra egna, med datum i namnet
  bak="$(ls -1d "$DATA"/fotolinjen.bak-* 2>/dev/null | sort | tail -1)"
  [ -n "$bak" ] || fel "det finns ingen tidigare export att lägga tillbaka"
  say "Läggs tillbaka: $bak"
  [ -d "$MAL" ] && say "Nuvarande export flyttas till: $DATA/fotolinjen.bort-$NU"
  if [ "$KOR" != "ja" ]; then say "Torrkörning. Kör med KOR=ja för att lägga tillbaka."; exit 0; fi
  if [ -d "$MAL" ]; then mv "$MAL" "$DATA/fotolinjen.bort-$NU" || fel "kunde inte flytta undan $MAL"; fi
  mv "$bak" "$MAL" || fel "kunde inte lägga tillbaka $bak"
  say "Klart. Servern läser fotona nästa gång värden väljer foton eller startar ett spel."
  exit 0
fi
[ "$LAGE" = "exportera" ] || fel "okänt läge: $LAGE (exportera eller tillbaka)"

[ -f "$URVAL" ] || fel "urvalet finns inte: $URVAL"
[ -d "$DATA" ] || fel "spelets data finns inte: $DATA"
docker exec "$DB" true > /dev/null 2>&1 || fel "containern $DB svarar inte"
docker exec "$APP" true > /dev/null 2>&1 || fel "containern $APP svarar inte"

rader=()
while IFS= read -r rad || [ -n "$rad" ]; do
  rad="${rad%$'\r'}"
  case "$rad" in ''|'#'*) continue ;; esac
  id="${rad%%|*}"
  plats=""
  [ "$id" != "$rad" ] && plats="${rad#*|}"
  [[ "$id" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]] || { say "hoppar över, inget Immich-id: $rad"; continue; }
  svar="$(docker exec -i "$DB" psql -U immich -d immich -At -F '|' -c "select extract(year from e.\"dateTimeOriginal\")::int, coalesce(e.city, ''), f.path from asset a join asset_exif e on e.\"assetId\" = a.id join asset_file f on f.\"assetId\" = a.id and f.type = 'preview' where a.id = '$id' and a.\"deletedAt\" is null limit 1" 2>/dev/null)"
  ar="${svar%%|*}"
  rest="${svar#*|}"
  ort="${rest%%|*}"
  bild="${rest#*|}"
  if ! [[ "$ar" =~ ^(19|20)[0-9]{2}$ ]] || [ -z "$bild" ] || [ "$bild" = "$rest" ]; then say "hoppar över, saknar år eller förhandsvisning: $id"; continue; fi
  [ -n "$plats" ] || plats="$(svenska "$ort")"
  rader+=("$id|$ar|$plats|$bild")
done < "$URVAL"

[ "${#rader[@]}" -gt 0 ] || fel "inga foton i urvalet gick att läsa"
say "Foton som exporteras: ${#rader[@]}"
for r in "${rader[@]}"; do
  IFS='|' read -r id ar plats _ <<< "$r"
  say "  $ar  ${plats:-(ingen plats)}  $id"
done
say "Mål: $MAL"
[ -d "$MAL" ] && say "Nuvarande export flyttas först till: $DATA/fotolinjen.bak-$NU"
if [ "$KOR" != "ja" ]; then say "Torrkörning. Kör med KOR=ja för att skriva."; exit 0; fi

ny="$DATA/.fotolinjen-ny-$NU"
mkdir -p "$ny" || fel "kunde inte skapa $ny"
kort="["
n=0
for r in "${rader[@]}"; do
  IFS='|' read -r id ar plats bild <<< "$r"
  f="$(slumpnamn)"
  if ! docker exec "$APP" ffmpeg -nostdin -loglevel error -i "$bild" -vf "scale='min(1600,iw)':-2" -map_metadata -1 -q:v 3 -f mjpeg pipe:1 > "$ny/$f.jpg" 2>/dev/null || [ ! -s "$ny/$f.jpg" ]; then
    rm -f "$ny/$f.jpg"
    say "hoppar över, bilden gick inte att spara om: $id"
    continue
  fi
  [ "$n" -gt 0 ] && kort+=","
  if [ -n "$plats" ]; then kort+="{\"f\":\"$f\",\"y\":$ar,\"plats\":\"$(json "$plats")\"}"; else kort+="{\"f\":\"$f\",\"y\":$ar}"; fi
  n=$((n + 1))
done
kort+="]"
[ "$n" -gt 0 ] || { rm -rf "$ny"; fel "inget foto gick att spara om"; }
printf '%s\n' "$kort" > "$ny/kort.json"

if [ -d "$MAL" ]; then mv "$MAL" "$DATA/fotolinjen.bak-$NU" || fel "kunde inte flytta undan $MAL"; fi
mv "$ny" "$MAL" || fel "kunde inte flytta $ny till $MAL"
chown -R 99:100 "$MAL"
chmod 0770 "$MAL"
chmod 0660 "$MAL"/*
say "Klart: $n foton i $MAL."
[ -d "$DATA/fotolinjen.bak-$NU" ] && say "Backa: LAGE=tillbaka KOR=ja bash $0"
say "Servern läser fotona nästa gång värden väljer foton eller startar ett spel."
)
