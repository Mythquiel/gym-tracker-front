// Polish translations for RepDB muscle names, body parts, equipment, and difficulty

export const muscleNamesPl: Record<string, string> = {
  // Primary/secondary muscles from RepDB
  rectus_abdominis: 'Mięsień prosty brzucha',
  transverse_abdominis: 'Mięsień poprzeczny brzucha',
  obliques: 'Mięśnie skośne brzucha',
  erector_spinae: 'Prostownik grzbietu',
  latissimus_dorsi: 'Najszerszy grzbietu',
  rhomboids: 'Mięśnie równoległoboczne',
  trapezius: 'Mięsień czworoboczny (kaptur)',
  anterior_deltoid: 'Naramienny przedni',
  lateral_deltoid: 'Naramienny boczny',
  posterior_deltoid: 'Naramienny tylny',
  pectoralis_major: 'Klatka piersiowa',
  pectoralis_minor: 'Mięsień piersiowy mniejszy',
  serratus_anterior: 'Mięsień zębaty przedni',
  biceps_brachii: 'Biceps',
  triceps_brachii: 'Triceps',
  brachialis: 'Mięsień ramienno-promieniowy',
  forearm_flexors: 'Zginacze przedramienia',
  forearm_extensors: 'Prostowniki przedramienia',
  wrist_flexors: 'Zginacze nadgarstka',
  wrist_extensors: 'Prostowniki nadgarstka',
  quadriceps: 'Czworogłowy uda',
  hamstrings: 'Dwugłowy uda',
  gluteus_maximus: 'Pośladek wielki',
  gluteus_medius: 'Pośladek średni',
  gluteus_minimus: 'Pośladek mały',
  hip_flexors: 'Zginacze bioder',
  adductors: 'Przywodziciele',
  abductors: 'Odwodziciele',
  calves: 'Łydki',
  gastrocnemius: 'Brzuchaty łydki',
  soleus: 'Płaszczkowaty',
  tibialis_anterior: 'Piszczelowy przedni',
  hip_adductors: 'Przywodziciele bioder',
  neck_flexors: 'Zginacze szyi',
  neck_extensors: 'Prostowniki szyi',
  infraspinatus: 'Podgrzebieniowy',
  supraspinatus: 'Nadgrzebieniowy',
  teres_major: 'Obły większy',
  teres_minor: 'Obły mniejszy',
  subscapularis: 'Podłopatkowy',
  levator_scapulae: 'Dźwigacz łopatki',
  lower_back: 'Dolne plecy',

  // Fallbacks for simple names
  chest: 'Klatka piersiowa',
  back: 'Plecy',
  shoulders: 'Barki',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Przedramiona',
  abs: 'Brzuch',
  core: 'Brzuch',
  glutes: 'Pośladki',
  quads: 'Czworogłowy uda',
  legs: 'Nogi',
};

export const bodyPartPl: Record<string, string> = {
  chest: 'Klatka piersiowa',
  back: 'Plecy',
  shoulders: 'Barki',
  upper_arms: 'Ramiona',
  forearms: 'Przedramiona',
  upper_legs: 'Uda',
  lower_legs: 'Łydki',
  core: 'Brzuch',
  full_body: 'Całe ciało',
  cardio: 'Cardio',
  neck: 'Szyja',
};

export const difficultyPl: Record<string, string> = {
  beginner: 'Początkujący',
  intermediate: 'Średniozaawansowany',
  advanced: 'Zaawansowany',
};

export const equipmentPl: Record<string, string> = {
  // Free weights
  barbell: 'Sztanga',
  dumbbell: 'Hantle',
  kettlebell: 'Kettlebell',
  ez_bar: 'Gryf łamany',
  hex_bar: 'Gryf hex (trap bar)',
  trap_bar: 'Gryf hex (trap bar)',
  plates: 'Talerze',
  plate: 'Talerz',

  // Cables & bands
  cable: 'Wyciąg',
  cable_machine: 'Wyciąg',
  resistance_band: 'Guma oporowa',
  loop_band: 'Guma oporowa (pętla)',
  band: 'Guma oporowa',
  suspension_trainer: 'Pasy TRX',
  trx: 'Pasy TRX',

  // Machines
  smith_machine: 'Suwnica Smitha',
  leg_press: 'Prasa do nóg',
  leg_curl: 'Maszyna — uginanie nóg',
  leg_extension: 'Maszyna — prostowanie nóg',
  hack_squat: 'Maszyna hack squat',
  hack_squat_machine: 'Maszyna hack squat',
  lat_pulldown_machine: 'Wyciąg górny',
  seated_row_machine: 'Maszyna wiosłowania',
  chest_press_machine: 'Maszyna wyciskania',
  chest_fly_machine: 'Maszyna do rozpiętków',
  pec_deck: 'Pec deck',
  shoulder_press_machine: 'Maszyna do wyciskania (barki)',
  dip_machine: 'Maszyna do dipów',
  dip_station: 'Stacja dipów',
  plate_loaded_dip_machine: 'Maszyna do dipów z obciążeniem',
  plate_loaded_lateral_raise_machine: 'Maszyna unoszenia bokiem z obciążeniem',
  assisted_pullup_machine: 'Maszyna do podciągania z asystą',
  bicep_curl_machine: 'Maszyna do uginania ramion',
  preacher_curl_machine: 'Maszyna na modlitewniku',
  tricep_extension_machine: 'Maszyna do prostowania ramion',
  ab_crunch_machine: 'Maszyna do brzuszków',
  back_extension_machine: 'Maszyna do hyperextensji',
  reverse_fly_machine: 'Maszyna odwrotnych rozpiętków',
  hip_abduction_machine: 'Maszyna odwodzenia bioder',
  hip_adduction_machine: 'Maszyna przywodzenia bioder',
  hip_thrust_machine: 'Maszyna do hip thrustów',
  glute_ham_developer: 'GHD (ławka do pośladków/ud)',
  donkey_calf_raise_machine: 'Maszyna do wspięć osła',
  seated_calf_raise_machine: 'Maszyna do wspięć siedząc',
  standing_calf_raise_machine: 'Maszyna do wspięć stojąc',
  shrug_machine: 'Maszyna do szragów',
  leg_curl_machine: 'Maszyna do uginania nóg',
  leg_extension_machine: 'Maszyna do prostowania nóg',
  machine: 'Maszyna',

  // Bodyweight & bars
  none: 'Bez sprzętu',
  bodyweight: 'Ciężar własny ciała',
  pull_up_bar: 'Drążek do podciągania',
  dip_bars: 'Poręcze do dipów',
  rings: 'Kółka gimnastyczne',
  gymnastics_rings: 'Kółka gimnastyczne',
  flat_bench: 'Ławeczka płaska',
  bench: 'Ławeczka',
  plyo_box: 'Skrzynka plyometryczna',
  box: 'Skrzynka',
  wall: 'Ściana',
  floor: 'Podłoga',

  // Accessories
  ab_wheel: 'Kółko do brzuszków',
  medicine_ball: 'Piłka lekarska',
  slam_ball: 'Piłka slam ball',
  wall_ball: 'Piłka wall ball',
  stability_ball: 'Piłka stabilizacyjna',
  exercise_ball: 'Piłka stabilizacyjna',
  bosu_ball: 'Bosu',
  balance_dome: 'Bosu',
  foam_roller: 'Roller',
  wrist_roller: 'Roller nadgarstkowy',
  landmine: 'Landmine',
  sandbag: 'Worek z piaskiem',
  sled: 'Sanie',
  climbing_rope: 'Lina do wspinania',
  rope: 'Lina',
  battle_rope: 'Liny treningowe',
  battle_ropes: 'Liny treningowe',
  step: 'Stopień',
  jump_rope: 'Skakanka',

  // Cardio machines
  treadmill: 'Bieżnia',
  stationary_bike: 'Rower stacjonarny',
  bicycle: 'Rower',
  elliptical: 'Orbitrek',
  air_bike: 'Rower powietrzny',
  rower: 'Wioślarze',
  rowing_machine: 'Wioślarze',
  ski_erg: 'Ergometr narciarski',
  stair_climber: 'Stepper (schody)',
};

/**
 * Equipment filter groups — each group aggregates multiple equipment values
 * so the filter dropdown stays manageable.
 */
export const EQUIPMENT_FILTER_GROUPS: { value: string; label: string; keys: string[] }[] = [
  { value: 'all', label: 'Wszystkie', keys: [] },
  { value: 'none', label: 'Bez sprzętu', keys: ['none'] },
  { value: 'barbell', label: 'Sztanga', keys: ['barbell'] },
  { value: 'dumbbell', label: 'Hantle', keys: ['dumbbell'] },
  { value: 'kettlebell', label: 'Kettlebell', keys: ['kettlebell'] },
  { value: 'ez_bar', label: 'Gryf łamany', keys: ['ez_bar'] },
  { value: 'cable', label: 'Wyciąg', keys: ['cable'] },
  { value: 'machine', label: 'Maszyny', keys: [
    'smith_machine', 'leg_press', 'leg_curl', 'leg_extension', 'hack_squat',
    'lat_pulldown_machine', 'seated_row_machine', 'chest_press_machine',
    'chest_fly_machine', 'pec_deck', 'shoulder_press_machine',
    'dip_machine', 'plate_loaded_dip_machine', 'plate_loaded_lateral_raise_machine',
    'assisted_pullup_machine', 'bicep_curl_machine', 'preacher_curl_machine',
    'tricep_extension_machine', 'ab_crunch_machine', 'back_extension_machine',
    'reverse_fly_machine', 'hip_abduction_machine', 'hip_adduction_machine',
    'hip_thrust_machine', 'glute_ham_developer', 'donkey_calf_raise_machine',
    'seated_calf_raise_machine', 'standing_calf_raise_machine', 'shrug_machine',
  ]},
  { value: 'band', label: 'Gumy', keys: ['resistance_band', 'loop_band'] },
  { value: 'trx', label: 'TRX / Kółka', keys: ['suspension_trainer', 'rings'] },
  { value: 'pull_up_bar', label: 'Drążek', keys: ['pull_up_bar', 'dip_station'] },
  { value: 'bench', label: 'Ławeczka', keys: ['flat_bench'] },
  { value: 'cardio_machine', label: 'Maszyny cardio', keys: [
    'treadmill', 'stationary_bike', 'bicycle', 'elliptical', 'air_bike',
    'rower', 'ski_erg', 'stair_climber',
  ]},
  { value: 'other', label: 'Inne', keys: [
    'ab_wheel', 'medicine_ball', 'slam_ball', 'wall_ball', 'stability_ball',
    'bosu_ball', 'landmine', 'sandbag', 'sled', 'climbing_rope', 'battle_rope',
    'plyo_box', 'jump_rope', 'plates', 'hex_bar', 'trap_bar', 'wrist_roller',
  ]},
];

export const categoryPl: Record<string, string> = {
  strength: 'Siłowe',
  cardio: 'Cardio',
  flexibility: 'Stretching',
  custom: 'Własne',
};

/** Translate a muscle name to Polish, falls back to original */
export function translateMuscle(name: string): string {
  return muscleNamesPl[name] || name;
}

/** Translate an equipment name to Polish, falls back to original */
export function translateEquipment(name: string): string {
  return equipmentPl[name] || name;
}

/** Translate a body part to Polish, falls back to original */
export function translateBodyPart(name: string): string {
  return bodyPartPl[name] || name;
}

/** Translate difficulty to Polish, falls back to original */
export function translateDifficulty(name: string): string {
  return difficultyPl[name] || name;
}

/** Translate category to Polish, falls back to original */
export function translateCategory(name: string): string {
  return categoryPl[name] || name;
}
