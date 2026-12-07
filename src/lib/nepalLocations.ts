export interface NepalDistrict {
  name: string;
  cities: string[];
}

export interface NepalProvince {
  name: string;
  capital: string;
  districts: NepalDistrict[];
}

export const NEPAL_PROVINCES: NepalProvince[] = [
  {
    name: 'Koshi Province',
    capital: 'Biratnagar',
    districts: [
      { name: 'Bhojpur', cities: ['Bhojpur', 'Shadananda', 'Hatuwagadhi', 'Temkemaiyung'] },
      { name: 'Dhankuta', cities: ['Dhankuta', 'Pakhribas', 'Mahalaxmi', 'Sangurigadhi'] },
      { name: 'Ilam', cities: ['Ilam', 'Deumai', 'Mai', 'Suryodaya', 'Fikkal'] },
      { name: 'Jhapa', cities: ['Birtamod', 'Damak', 'Mechinagar', 'Bhadrapur', 'Arjundhara', 'Kankai', 'Shivasatakshi', 'Gauradaha'] },
      { name: 'Khotang', cities: ['Diktel Rupakot Majhuwagadhi', 'Halesi Tuwachung', 'Khotehang'] },
      { name: 'Morang', cities: ['Biratnagar', 'Sundarharaicha', 'Belbari', 'Pathari Shanishchare', 'Urlabari', 'Rangeli', 'Letang', 'Ratuwamai'] },
      { name: 'Okhaldhunga', cities: ['Siddhicharan', 'Champadevi', 'Khijidemba'] },
      { name: 'Panchthar', cities: ['Phidim', 'Yangwarak', 'Falgunanda'] },
      { name: 'Sankhuwasabha', cities: ['Khandbari', 'Chainpur', 'Dharmadevi', 'Madi'] },
      { name: 'Solukhumbu', cities: ['Solu Dudhkunda', 'Khumbu Pasanglhamu', 'Namche Bazaar', 'Lukla'] },
      { name: 'Sunsari', cities: ['Itahari', 'Dharan', 'Inaruwa', 'Duhabi', 'Ramdhuni', 'Barahakshetra'] },
      { name: 'Taplejung', cities: ['Phungling', 'Aathrai Tribeni', 'Sirijangha'] },
      { name: 'Terhathum', cities: ['Myanglung', 'Laligurans', 'Aathrai'] },
      { name: 'Udayapur', cities: ['Triyuga (Gaighat)', 'Katari', 'Chaudandigadhi', 'Belaka'] },
    ],
  },
  {
    name: 'Madhesh Province',
    capital: 'Janakpurdham',
    districts: [
      { name: 'Bara', cities: ['Kalaiya', 'Jeetpursimara', 'Nijgadh', 'Kolhabi', 'Mahagadhimai', 'Pacharauta'] },
      { name: 'Dhanusha', cities: ['Janakpurdham', 'Chhireshwarnath', 'Dhanushadham', 'Mithila (Dhalkebar)', 'Sabaila', 'Shahidnagar'] },
      { name: 'Mahottari', cities: ['Jaleshwar', 'Bardibas', 'Gaushala', 'Manra Siswa', 'Matihani'] },
      { name: 'Parsa', cities: ['Birgunj', 'Pokhariya', 'Bahudarmai', 'Parsagadhi'] },
      { name: 'Rautahat', cities: ['Gaur', 'Chandrapur', 'Garuda', 'Brindaban', 'Gujara'] },
      { name: 'Saptari', cities: ['Rajbiraj', 'Kanchanrup', 'Shambhunath', 'Dakneshwori', 'Khadak', 'Hanumannagar Kankalini'] },
      { name: 'Sarlahi', cities: ['Malangwa', 'Lalbandi', 'Hariwon', 'Barahathawa', 'Ishworpur', 'Bagmati'] },
      { name: 'Siraha', cities: ['Lahan', 'Siraha', 'Mirchaiya', 'Golbazar', 'Dhangadhimai', 'Kalyanpur'] },
    ],
  },
  {
    name: 'Bagmati Province',
    capital: 'Hetauda',
    districts: [
      { name: 'Bhaktapur', cities: ['Bhaktapur', 'Madhyapur Thimi', 'Suryabinayak', 'Changunarayan'] },
      { name: 'Chitwan', cities: ['Bharatpur', 'Ratnanagar', 'Khairahani', 'Kalika', 'Rapti', 'Madi'] },
      { name: 'Dhading', cities: ['Nilkantha (Dhading Besi)', 'Dhunibeshi', 'Gajuri', 'Galchhi'] },
      { name: 'Dolakha', cities: ['Bhimeshwar (Charikot)', 'Jiri', 'Kalinchowk'] },
      { name: 'Kathmandu', cities: ['Kathmandu', 'Kirtipur', 'Budhanilkantha', 'Tokha', 'Chandragiri', 'Nagarjun', 'Gokarneshwor', 'Kageshwori Manohara', 'Tarakeshwor', 'Shankharapur', 'Dakshinkali'] },
      { name: 'Kavrepalanchok', cities: ['Dhulikhel', 'Banepa', 'Panauti', 'Panchkhal', 'Namobuddha', 'Mandandeupur'] },
      { name: 'Lalitpur', cities: ['Lalitpur (Patan)', 'Mahalaxmi', 'Godawari', 'Konjyosom'] },
      { name: 'Makwanpur', cities: ['Hetauda', 'Thaha (Palung)', 'Manahari'] },
      { name: 'Nuwakot', cities: ['Bidur', 'Belkotgadhi', 'Kakani', 'Trishuli'] },
      { name: 'Ramechhap', cities: ['Manthali', 'Ramechhap', 'Umakunda'] },
      { name: 'Rasuwa', cities: ['Dhunche (Gosaikunda)', 'Kalika', 'Uttargaya'] },
      { name: 'Sindhuli', cities: ['Kamalamai (Sindhulimadhi)', 'Dudhauli', 'Golanjor'] },
      { name: 'Sindhupalchok', cities: ['Chautara Sangachokgadhi', 'Melamchi', 'Barhabise', 'Bhotekoshi'] },
    ],
  },
  {
    name: 'Gandaki Province',
    capital: 'Pokhara',
    districts: [
      { name: 'Baglung', cities: ['Baglung', 'Galkot', 'Jaimini', 'Dhorpatan'] },
      { name: 'Gorkha', cities: ['Gorkha', 'Palungtar', 'Barpak Sulikot', 'Manakamana'] },
      { name: 'Kaski', cities: ['Pokhara', 'Annapurna', 'Machhapuchchhre', 'Rupa', 'Madi'] },
      { name: 'Lamjung', cities: ['Besisahar', 'Sundarbazar', 'Madhya Nepal', 'Rainas'] },
      { name: 'Manang', cities: ['Chame', 'Manang Ngisyang', 'Narpa Bhumi'] },
      { name: 'Mustang', cities: ['Jomsom (Gharpajhong)', 'Lo Manthang', 'Thasang'] },
      { name: 'Myagdi', cities: ['Beni', 'Mangala', 'Annapurna'] },
      { name: 'Nawalpur (Nawalparasi East)', cities: ['Kawasoti', 'Gaindakot', 'Devchuli', 'Madhyabindu'] },
      { name: 'Parbat', cities: ['Kushma', 'Phalewas', 'Jaljala'] },
      { name: 'Syangja', cities: ['Putalibazar', 'Waling', 'Galyang', 'Chapakot', 'Bhirkot'] },
      { name: 'Tanahun', cities: ['Byas (Damauli)', 'Shuklagandaki (Dulegauda)', 'Bhanu', 'Bhimad'] },
    ],
  },
  {
    name: 'Lumbini Province',
    capital: 'Deukhuri (Dang)',
    districts: [
      { name: 'Arghakhanchi', cities: ['Sandhikharka', 'Sitganga', 'Bhumikasthan'] },
      { name: 'Banke', cities: ['Nepalgunj', 'Kohalpur', 'Khajura', 'Baijanath'] },
      { name: 'Bardiya', cities: ['Gulariya', 'Bansgadhi', 'Rajapur', 'Thakurbaba', 'Madhuwan', 'Barbardiya'] },
      { name: 'Dang', cities: ['Ghorahi', 'Tulsipur', 'Lamahi', 'Rapti (Deukhuri)'] },
      { name: 'Eastern Rukum', cities: ['Rukumkot (Sisne)', 'Putha Uttarganga', 'Bhume'] },
      { name: 'Gulmi', cities: ['Resunga (Tamghas)', 'Musikot', 'Satyawati'] },
      { name: 'Kapilvastu', cities: ['Kapilvastu (Taulihawa)', 'Banganga', 'Buddhabhumi', 'Shivaraj', 'Krishnanagar'] },
      { name: 'Palpa', cities: ['Tansen', 'Rampur', 'Ramdik', 'Bagnaskali'] },
      { name: 'Parasi (Nawalparasi West)', cities: ['Ramgram (Parasi)', 'Sunwal', 'Bardaghat'] },
      { name: 'Pyuthan', cities: ['Pyuthan', 'Swargadwari', 'Jhimruk'] },
      { name: 'Rolpa', cities: ['Rolpa (Liwang)', 'Sunilsmriti', 'Runtigadhi'] },
      { name: 'Rupandehi', cities: ['Butwal', 'Siddharthanagar (Bhairahawa)', 'Tilottama', 'Devdaha', 'Lumbini Sanskritik', 'Sainamaina'] },
    ],
  },
  {
    name: 'Karnali Province',
    capital: 'Birendranagar',
    districts: [
      { name: 'Dailekh', cities: ['Narayan (Dailekh)', 'Dullu', 'Chamunda Bindrasaini', 'Aathbis'] },
      { name: 'Dolpa', cities: ['Thuli Bheri (Dunai)', 'Tripurasundari', 'Shey Phoksundo'] },
      { name: 'Humla', cities: ['Simikot', 'Namkha', 'Sarkegad'] },
      { name: 'Jajarkot', cities: ['Bheri (Khalanga)', 'Chhedagad', 'Nalgad'] },
      { name: 'Jumla', cities: ['Chandannath', 'Sinja', 'Tila'] },
      { name: 'Kalikot', cities: ['Khandachakra (Manma)', 'Raskot', 'Tilagufa'] },
      { name: 'Mugu', cities: ['Chhayanath Rara (Gamgadhi)', 'Khatyad', 'Mugum Karmarong'] },
      { name: 'Salyan', cities: ['Sharada (Khalanga)', 'Bagchaur', 'Bangad Kupinde'] },
      { name: 'Surkhet', cities: ['Birendranagar', 'Bheriganga', 'Gurbhakot', 'Panchpuri', 'Lekbeshi'] },
      { name: 'Western Rukum', cities: ['Musikot', 'Chaurjahari', 'Aathbiskot'] },
    ],
  },
  {
    name: 'Sudurpashchim Province',
    capital: 'Godawari (Kailali)',
    districts: [
      { name: 'Achham', cities: ['Mangalsen', 'Sanphebagar', 'Kamalbazar', 'Panchadewal Binayak'] },
      { name: 'Baitadi', cities: ['Dasharathchand', 'Patan', 'Melauli', 'Purchaudi'] },
      { name: 'Bajhang', cities: ['Jaya Prithvi (Chainpur)', 'Bungal', 'Thalara'] },
      { name: 'Bajura', cities: ['Badimalika (Martadi)', 'Budhiganga', 'Budhinanda', 'Tribeni'] },
      { name: 'Dadeldhura', cities: ['Amargadhi', 'Parashuram', 'Navadurga'] },
      { name: 'Darchula', cities: ['Mahakali (Khalanga)', 'Shailyashikhar', 'Malikarjun'] },
      { name: 'Doti', cities: ['Dipayal Silgadhi', 'Shikhar', 'Purbichauki'] },
      { name: 'Kailali', cities: ['Dhangadhi', 'Tikapur', 'Ghodaghodi', 'Lamkichuha', 'Godawari (Attariya)', 'Gauriganga', 'Bhajani'] },
      { name: 'Kanchanpur', cities: ['Bhimdatta (Mahendranagar)', 'Bedkot', 'Shuklaphanta', 'Punarbas', 'Krishnapur', 'Belauri', 'Dodhara Chandani'] },
    ],
  },
];

export function getDistrictsForProvince(provinceName: string): NepalDistrict[] {
  const found = NEPAL_PROVINCES.find((p) => p.name === provinceName);
  return found ? found.districts : [];
}

export function getCitiesForDistrict(provinceName: string, districtName: string): string[] {
  const districts = getDistrictsForProvince(provinceName);
  const found = districts.find((d) => d.name === districtName);
  return found ? found.cities : [];
}

export function formatNepalSchoolAddress(params: {
  streetAddress?: string;
  city: string;
  district?: string;
  province?: string;
}): string {
  const parts = [
    params.streetAddress?.trim(),
    params.city.trim(),
    params.district?.trim() ? `${params.district.trim()} District` : '',
    params.province?.trim(),
    'Nepal',
  ].filter(Boolean);
  return parts.join(', ');
}
