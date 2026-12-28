import type { Amenity } from "../../db/property-amenities";

type SeedPlace = { microdistrict?: string; metro?: string; amenities?: readonly Amenity[] };

const ALL = ["eoselya", "shelter", "backup_power"] as const;

/** Neighbourhood, nearest metro station and marked signs of the demo listings, by slug. Not listed = nothing known. */
export const SEED_PLACES: Readonly<Record<string, SeedPlace>> = {
  // sale: flats
  "2-kimnatna-kvartyra-na-oboloni-3f9a1c": { microdistrict: "Оболонь", metro: "Оболонь", amenities: ["eoselya", "shelter"] },
  "studiia-v-novobudovi-na-pechersku-b27d40": { microdistrict: "Печерськ", metro: "Печерська", amenities: ALL },
  "2-kimnatna-kvartyra-lisovyi-masyv-c81e5a": { microdistrict: "Лісовий масив", metro: "Лісова", amenities: ["eoselya"] },
  "pentkhaus-z-terasoiu-holosiiv-7d02ef": { microdistrict: "Голосієво", metro: "Либідська", amenities: ["shelter", "backup_power"] },
  "hostynka-bilia-metro-akademmistechko-1be683": { microdistrict: "Академмістечко", metro: "Академмістечко", amenities: ["eoselya"] },
  "3-kimnatna-kvartyra-bohdana-khmelnytskoho-e4a9b6": { microdistrict: "Старе місто", metro: "Університет", amenities: ["shelter"] },
  "2-kimnatna-kvartyra-na-podoli-52c7d8": { microdistrict: "Поділ", metro: "Контрактова площа" },
  "1-kimnatna-kvartyra-na-berezniakakh-9a5d02": { microdistrict: "Березняки", metro: "Лівобережна", amenities: ["eoselya", "backup_power"] },
  "gostynka-na-sviatoshyni-zhmerynska-c4a1e2": { microdistrict: "Борщагівка", metro: "Житомирська", amenities: ["eoselya"] },
  "1-kimnatna-kvartyra-pozniaky-yaltynska-d92b07": { microdistrict: "Позняки", metro: "Позняки", amenities: ALL },
  "1-kimnatna-kvartyra-raiduzhna-a68f13": { microdistrict: "Райдужний масив", metro: "Лівобережна", amenities: ["shelter"] },
  "3-kimnatna-kvartyra-pecherskyi-instytutska-5b1e90": { microdistrict: "Липки", metro: "Хрещатик", amenities: ["shelter", "backup_power"] },
  "3-kimnatna-kvartyra-shevchenkivskyi-hlybochytska-7f30c4": { microdistrict: "Лук'янівка", metro: "Лук'янівська", amenities: ["shelter", "backup_power"] },
  "3-kimnatna-kvartyra-holosiivskyi-antonovycha-e2d855": { microdistrict: "Голосієво", metro: "Олімпійська", amenities: ["backup_power"] },
  "2-kimnatna-kvartyra-obolon-tymoshenka-3c9a47": { microdistrict: "Оболонь", metro: "Мінська", amenities: ["eoselya", "shelter"] },
  "2-kimnatna-kvartyra-kharkivskyi-masyv-revutskoho-81b6d2": { microdistrict: "Харківський масив", metro: "Харківська", amenities: ["eoselya", "backup_power"] },
  "1-kimnatna-kvartyra-dniprovskyi-kaunaska-0d47fa": { microdistrict: "Дарниця", metro: "Дарниця", amenities: ["eoselya"] },
  "1-kimnatna-kvartyra-troieshchyna-saburova-9e2c36": { microdistrict: "Вигурівщина-Троєщина", amenities: ["eoselya", "shelter"] },
  "2-kimnatna-kvartyra-podil-khoryva-4a7d18": { microdistrict: "Поділ", metro: "Контрактова площа", amenities: ["shelter"] },
  "2-kimnatna-kvartyra-pecherskyi-konovaltsia-b53e60": { microdistrict: "Печерськ", metro: "Печерська", amenities: ["shelter", "backup_power"] },
  "3-kimnatna-kvartyra-shevchenkivskyi-bahhovutivska-6c0f91": { microdistrict: "Татарка", metro: "Лук'янівська", amenities: ["shelter"] },
  "2-kimnatna-kvartyra-solomianka-heroiv-aviatsii-7d41b8": { microdistrict: "Відрадний", metro: "Берестейська", amenities: ALL },
  // long rent and daily rent: flats
  "1-kimnatna-kvartyra-v-orendu-saksahanskoho-0a6b93": { microdistrict: "Старе місто", metro: "Університет", amenities: ["shelter"] },
  "2-kimnatna-kvartyra-orenda-kharkivskyi-masyv-9c3e17": { microdistrict: "Харківський масив", metro: "Харківська", amenities: ["backup_power"] },
  "3-kimnatna-kvartyra-orenda-holosiivskyi-prospekt-d15f28": { microdistrict: "Голосієво", metro: "Голосіївська", amenities: ["shelter", "backup_power"] },
  "1-kimnatna-kvartyra-podobovo-prorizna-6e84a0": { microdistrict: "Старе місто", metro: "Золоті ворота", amenities: ["shelter"] },
  "2-kimnatna-kvartyra-podobovo-kostiantynivska-ab20d4": { microdistrict: "Поділ", metro: "Тараса Шевченка", amenities: ["backup_power"] },
  "studiia-podobovo-povitroflotskyi-prospekt-f3b7c5": { microdistrict: "Солом'янка", metro: "Вокзальна" },
  "1-kimnatna-kvartyra-orenda-zakrevskoho-f17b2a": { microdistrict: "Вигурівщина-Троєщина", amenities: ["shelter"] },
  "1-kimnatna-kvartyra-orenda-symyrenka-2e8c75": { microdistrict: "Борщагівка", metro: "Житомирська" },
  "1-kimnatna-kvartyra-orenda-obolon-heroiv-dnipra-a30d19": { microdistrict: "Оболонь", metro: "Героїв Дніпра", amenities: ["shelter", "backup_power"] },
  "2-kimnatna-kvartyra-orenda-kruhlouniversytetska-7b64e8": { microdistrict: "Липки", metro: "Хрещатик", amenities: ["backup_power"] },
  "2-kimnatna-kvartyra-orenda-verkhnii-val-5d90c3": { microdistrict: "Поділ", metro: "Контрактова площа", amenities: ["shelter"] },
  "3-kimnatna-kvartyra-orenda-tarasivska-c8e2b4": { microdistrict: "Старе місто", metro: "Університет", amenities: ["shelter"] },
  "1-kimnatna-kvartyra-orenda-solomianka-donetska-b52e90": { microdistrict: "Чоколівка", metro: "Берестейська", amenities: ["backup_power"] },
  "studiia-podobovo-pecherskyi-lesi-ukrainky-1b9c64": { microdistrict: "Печерськ", metro: "Печерська", amenities: ["shelter", "backup_power"] },
  "1-kimnatna-kvartyra-podobovo-obolon-3d57a9": { microdistrict: "Оболонь", metro: "Оболонь", amenities: ["shelter"] },
  "2-kimnatna-kvartyra-podobovo-holosiiv-4e8a21": { microdistrict: "Голосієво", metro: "Васильківська" },
  "studiia-podobovo-podil-sahaidachnoho-9a2d73": { microdistrict: "Поділ", metro: "Поштова площа", amenities: ["shelter"] },
  // houses
  "taunkhaus-u-feofanii-2f97d3": { microdistrict: "Феофанія", amenities: ["backup_power"] },
  "budynok-u-feofanii-akademika-zabolotnoho-9e4b60": { microdistrict: "Феофанія", amenities: ["shelter", "backup_power"] },
  "prostorii-budynok-u-kozyni-8a52b6": { amenities: ["shelter", "backup_power"] },
  "budynok-v-irpeni-nezalezhnosti-d83f15": { amenities: ["backup_power"] },
  "chastyna-budynku-v-buchi-c6e01a": { amenities: ["eoselya"] },
  "budynok-v-orendu-u-vyshnevomu-74b3f9": { amenities: ["backup_power"] },
  // commercial
  "ofis-na-shovkovychnii-b4a8d7": { microdistrict: "Липки", metro: "Кловська", amenities: ["shelter", "backup_power"] },
  "torhove-prymishchennia-yaroslavskii-5a1f63": { microdistrict: "Поділ", metro: "Контрактова площа" },
  "restoran-yaroslavovomu-valu-d83b19": { microdistrict: "Старе місто", metro: "Золоті ворота", amenities: ["backup_power"] },
  "ofis-v-orendu-obolon-heroiv-stalinhradu-6f2e83": { microdistrict: "Оболонь", metro: "Мінська", amenities: ["shelter", "backup_power"] },
  "torhove-prymishchennia-orenda-verkhovnoi-rady-3b77d0": { microdistrict: "Воскресенка", metro: "Дарниця" },
  "ofis-v-orendu-vasylkivska-e1c56a": { microdistrict: "Голосієво", metro: "Васильківська", amenities: ["backup_power"] },
  "ofis-v-orendu-volodymyrska-9d04f7": { microdistrict: "Старе місто", metro: "Золоті ворота", amenities: ["shelter"] },
  "ofis-na-hrushevskoho-pecherskyi-4c18b9": { microdistrict: "Липки", metro: "Арсенальна", amenities: ["shelter", "backup_power"] },
  "torhove-prymishchennia-obolonskyi-prospekt-a7e320": { microdistrict: "Оболонь", metro: "Оболонь" },
};
