/**
 * Tamil Nadu Government Service Centers Directory across all 38 districts & 308 taluks:
 * - Arasu e-Sevai Centers (Collectorates, Greater Chennai Corporation Zonal Offices, and all Taluk Offices)
 * - District & Taluk Revenue Offices (District Collectorates, RDO / Sub-Collector, and Taluk Offices)
 * - Welfare Department Offices (DSWO, ADW & BC/MBC Welfare, Differently Abled Welfare, TAHDCO)
 */

const DISTRICT_META = {
  "Ariyalur": {
    "lat": 11.1293,
    "lng": 79.0765,
    "nic": "ariyalur",
    "pincode": "621704",
    "locality": "Master Plan Complex, Jayankondam Road, Ariyalur"
  },
  "Chengalpattu": {
    "lat": 12.6742,
    "lng": 79.9775,
    "nic": "chengalpattu",
    "pincode": "603001",
    "locality": "GST Road, Collectorate Campus, Chengalpattu",
    "dswoPhone": "9150056859"
  },
  "Chennai": {
    "lat": 13.096,
    "lng": 80.2922,
    "nic": "chennai",
    "pincode": "600001",
    "locality": "Singaravelar Maligai, Rajaji Salai, Parrys, Chennai",
    "dswoPhone": "9150056800"
  },
  "Coimbatore": {
    "lat": 11.0005,
    "lng": 76.9674,
    "nic": "coimbatore",
    "pincode": "641018",
    "locality": "Old Post Office Road, State Bank Road, Gopalapuram, Coimbatore",
    "dswoPhone": "9150056897"
  },
  "Cuddalore": {
    "lat": 11.772,
    "lng": 79.7565,
    "nic": "cuddalore",
    "pincode": "607001",
    "locality": "Pennaiyar Road, Manjakuppam, Cuddalore"
  },
  "Dharmapuri": {
    "lat": 12.1055,
    "lng": 78.1479,
    "nic": "dharmapuri",
    "pincode": "636705",
    "locality": "Salem Main Road (Old NH7), Collectorate Campus, Dharmapuri"
  },
  "Dindigul": {
    "lat": 10.3912,
    "lng": 77.9632,
    "nic": "dindigul",
    "pincode": "624004",
    "locality": "Velunachiyar Valagam, Collectorate Campus, Dindigul"
  },
  "Erode": {
    "lat": 11.3343,
    "lng": 77.7075,
    "nic": "erode",
    "pincode": "638011",
    "locality": "Perundurai Road, Sampath Nagar, Erode"
  },
  "Kallakurichi": {
    "lat": 11.7384,
    "lng": 79.0437,
    "nic": "kallakurichi",
    "pincode": "606202",
    "locality": "NH79, Thiyagadurgam Road, Collectorate Campus, Kallakurichi",
    "dswoPhone": "9150056860"
  },
  "Kanchipuram": {
    "lat": 12.8219,
    "lng": 79.6984,
    "nic": "kancheepuram",
    "pincode": "631501",
    "locality": "Vandavasi Road, Collectorate Campus, Kanchipuram"
  },
  "Kanyakumari": {
    "lat": 8.1797,
    "lng": 77.4244,
    "nic": "kanniyakumari",
    "pincode": "629001",
    "locality": "Collectorate Campus, Ramavarmapuram, Nagercoil, Kanyakumari"
  },
  "Karur": {
    "lat": 10.9369,
    "lng": 78.0891,
    "nic": "karur",
    "pincode": "639007",
    "locality": "Thanthonimalai, Collectorate Campus, Karur"
  },
  "Krishnagiri": {
    "lat": 12.5516,
    "lng": 78.1976,
    "nic": "krishnagiri",
    "pincode": "635115",
    "locality": "Collector Office Road, Rayakottai Bypass, Krishnagiri"
  },
  "Madurai": {
    "lat": 9.927,
    "lng": 78.135,
    "nic": "madurai",
    "pincode": "625020",
    "locality": "New Collectorate Building, Alagar Kovil Road, Madurai",
    "dswoPhone": "9150057354"
  },
  "Mayiladuthurai": {
    "lat": 11.1019,
    "lng": 79.6503,
    "nic": "mayiladuthurai",
    "pincode": "609001",
    "locality": "Collectorate Campus, Mannampandal Road, Mayiladuthurai"
  },
  "Nagapattinam": {
    "lat": 10.7995,
    "lng": 79.8374,
    "nic": "nagapattinam",
    "pincode": "611001",
    "locality": "Collectorate Master Plan Complex, Nagapattinam"
  },
  "Namakkal": {
    "lat": 11.2491,
    "lng": 78.128,
    "nic": "namakkal",
    "pincode": "637003",
    "locality": "Tiruchengode Road, Thummankurichi, Namakkal"
  },
  "Nilgiris": {
    "lat": 11.4127,
    "lng": 76.7028,
    "nic": "nilgiris",
    "pincode": "643001",
    "locality": "Commissioners Road, Udhagamandalam (Ooty), Nilgiris"
  },
  "Perambalur": {
    "lat": 11.2243,
    "lng": 78.8756,
    "nic": "perambalur",
    "pincode": "621212",
    "locality": "NH-45 Master Plan Complex, Collectorate Campus, Perambalur"
  },
  "Pudukkottai": {
    "lat": 10.3865,
    "lng": 78.8076,
    "nic": "pudukkottai",
    "pincode": "622005",
    "locality": "Trichy-Ramanathapuram Road, Collectorate Campus, Pudukkottai"
  },
  "Ramanathapuram": {
    "lat": 9.3639,
    "lng": 78.8395,
    "nic": "ramanathapuram",
    "pincode": "623503",
    "locality": "Sethupathi Nagar, Collectorate Complex, Ramanathapuram"
  },
  "Ranipet": {
    "lat": 12.9448,
    "lng": 79.3192,
    "nic": "ranipet",
    "pincode": "632401",
    "locality": "Madras-Bangalore Trunk Road, Bharathi Nagar, Ranipet"
  },
  "Salem": {
    "lat": 11.6565,
    "lng": 78.1568,
    "nic": "salem",
    "pincode": "636001",
    "locality": "Fort Main Road, Collectorate Campus, Salem",
    "dswoPhone": "9150057631"
  },
  "Sivaganga": {
    "lat": 9.8615,
    "lng": 78.4907,
    "nic": "sivaganga",
    "pincode": "630562",
    "locality": "Maruthupandiyar Nagar, Collectorate Campus, Sivaganga"
  },
  "Tenkasi": {
    "lat": 8.9639,
    "lng": 77.3054,
    "nic": "tenkasi",
    "pincode": "627811",
    "locality": "Collectorate Campus, Tenkasi"
  },
  "Thanjavur": {
    "lat": 10.7332,
    "lng": 79.0923,
    "nic": "thanjavur",
    "pincode": "613010",
    "locality": "Trichy Main Road, New Collectorate Campus, Thanjavur"
  },
  "Theni": {
    "lat": 10.009,
    "lng": 77.47,
    "nic": "theni",
    "pincode": "625531",
    "locality": "Madurai Main Road, Collectorate Campus, Theni"
  },
  "Thoothukudi": {
    "lat": 8.7751,
    "lng": 78.0916,
    "nic": "thoothukudi",
    "pincode": "628101",
    "locality": "Korampallam, Collectorate Campus, Thoothukudi",
    "dswoPhone": "9150058316"
  },
  "Tiruchirappalli": {
    "lat": 10.7787,
    "lng": 78.6899,
    "nic": "tiruchirappalli",
    "pincode": "620001",
    "locality": "Race Course Road, Kajamalai, Tiruchirappalli",
    "dswoPhone": "9150058249"
  },
  "Tirunelveli": {
    "lat": 8.723,
    "lng": 77.7124,
    "nic": "tirunelveli",
    "pincode": "627009",
    "locality": "Kokkirakulam, Collectorate Campus, Tirunelveli",
    "dswoPhone": "9150058013"
  },
  "Tirupathur": {
    "lat": 12.4994,
    "lng": 78.5666,
    "nic": "tirupathur",
    "pincode": "635601",
    "locality": "Collectorate Campus, Tirupathur"
  },
  "Tiruppur": {
    "lat": 11.0831,
    "lng": 77.3378,
    "nic": "tiruppur",
    "pincode": "641604",
    "locality": "Palladam Road, Karuppa Gaundanpalayam, Tiruppur"
  },
  "Tiruvallur": {
    "lat": 13.1433,
    "lng": 79.8943,
    "nic": "tiruvallur",
    "pincode": "602001",
    "locality": "Chinna Ekkadu, Jaya Nagar, Collectorate Campus, Tiruvallur"
  },
  "Tiruvannamalai": {
    "lat": 12.2709,
    "lng": 79.0722,
    "nic": "tiruvannamalai",
    "pincode": "606604",
    "locality": "Vengikkal, Collectorate Campus, Tiruvannamalai"
  },
  "Tiruvarur": {
    "lat": 10.7768,
    "lng": 79.6208,
    "nic": "tiruvarur",
    "pincode": "610004",
    "locality": "Vilamal, Collectorate Campus, Tiruvarur"
  },
  "Vellore": {
    "lat": 12.9357,
    "lng": 79.1508,
    "nic": "vellore",
    "pincode": "632009",
    "locality": "Sathuvachari, Collectorate Campus, Vellore",
    "dswoPhone": "9150058364"
  },
  "Viluppuram": {
    "lat": 11.9335,
    "lng": 79.4826,
    "nic": "viluppuram",
    "pincode": "605602",
    "locality": "Collector Office Road, Master Plan Complex, Viluppuram"
  },
  "Virudhunagar": {
    "lat": 9.5563,
    "lng": 77.9474,
    "nic": "virudhunagar",
    "pincode": "626002",
    "locality": "Soolakarai, Collectorate Campus, Virudhunagar"
  }
};

const GCC_ZONES = [
  {
    "zone": "Zone 1 - Thiruvottiyur",
    "address": "No. 947, Thiruvottiyur High Road, Thiruvottiyur, Chennai - 600019",
    "pincode": "600019",
    "lat": 12.97255,
    "lng": 80.19368
  },
  {
    "zone": "Zone 2 - Manali",
    "address": "No. 127, Padasalai Street, Manali, Chennai - 600068",
    "pincode": "600068",
    "lat": 13.18106,
    "lng": 80.26942
  },
  {
    "zone": "Zone 3 - Madhavaram",
    "address": "No. 1, Thattankulam Street, Madhavaram, Chennai - 600060",
    "pincode": "600060",
    "lat": 13.14136,
    "lng": 80.23251
  },
  {
    "zone": "Zone 4 - Tondiarpet",
    "address": "No. 266, Thiruvottiyur High Road, Tondiarpet, Chennai - 600021",
    "pincode": "600021",
    "lat": 13.12328,
    "lng": 80.28593
  },
  {
    "zone": "Zone 5 - Royapuram",
    "address": "No. 62, Basin Bridge Road, Royapuram, Chennai - 600079",
    "pincode": "600079",
    "lat": 13.0827,
    "lng": 80.2707
  },
  {
    "zone": "Zone 6 - Thiru. Vi. Ka. Nagar",
    "address": "No. 5, Anderson Road, Ayanavaram, Chennai - 600023",
    "pincode": "600023",
    "lat": 13.09462,
    "lng": 80.23541
  },
  {
    "zone": "Zone 7 - Ambattur",
    "address": "CTH Road, Ambattur Corporation Office Campus, Chennai - 600053",
    "pincode": "600053",
    "lat": 13.10662,
    "lng": 80.16797
  },
  {
    "zone": "Zone 8 - Anna Nagar",
    "address": "No. 36B, Pulla Avenue, Shenoy Nagar, Chennai - 600030",
    "pincode": "600030",
    "lat": 13.07715,
    "lng": 80.22554
  },
  {
    "zone": "Zone 9 - Teynampet",
    "address": "No. 4, 4th Cross Street, Lake View Road, Nungambakkam, Chennai - 600034",
    "pincode": "600034",
    "lat": 13.06206,
    "lng": 80.24049
  },
  {
    "zone": "Zone 10 - Kodambakkam",
    "address": "No. 64, N.S.K. Salai, Kodambakkam, Chennai - 600024",
    "pincode": "600024",
    "lat": 13.05166,
    "lng": 80.23069
  },
  {
    "zone": "Zone 11 - Valasaravakkam",
    "address": "No. 33, Arcot Road, Valasaravakkam, Chennai - 600087",
    "pincode": "600087",
    "lat": 13.04302,
    "lng": 80.17521
  },
  {
    "zone": "Zone 12 - Alandur",
    "address": "No. 1, New Street, Alandur, Chennai - 600016",
    "pincode": "600016",
    "lat": 13.00313,
    "lng": 80.20444
  },
  {
    "zone": "Zone 13 - Adyar",
    "address": "No. 115, Dr. Muthulakshmi Salai, Adyar, Chennai - 600020",
    "pincode": "600020",
    "lat": 13.00645,
    "lng": 80.25778
  },
  {
    "zone": "Zone 14 - Perungudi",
    "address": "No. 6/64, Puzhuthivakkam Main Road, Perungudi, Chennai - 600091",
    "pincode": "600091",
    "lat": 12.97255,
    "lng": 80.19368
  },
  {
    "zone": "Zone 15 - Sholinganallur",
    "address": "No. 120, Rajiv Gandhi Salai (OMR), Sholinganallur, Chennai - 600119",
    "pincode": "600119",
    "lat": 12.91795,
    "lng": 80.22689
  }
];

const TALUKS_BY_DISTRICT = {
  "Ariyalur": {
    "Ariyalur": {
      "lat": 11.13849,
      "lng": 79.07556
    },
    "Andimadam": {
      "lat": 11.31593,
      "lng": 79.35385
    },
    "Sendurai": {
      "lat": 11.2539,
      "lng": 79.17715
    },
    "Udayarpalayam": {
      "lat": 11.18427,
      "lng": 79.2957
    }
  },
  "Chengalpattu": {
    "Tambaram": {
      "lat": 12.92421,
      "lng": 80.12779
    },
    "Thirukalukundram": {
      "lat": 12.6021,
      "lng": 80.0592
    },
    "Chengalpattu": {
      "lat": 12.65939,
      "lng": 79.96607
    },
    "Cheyyur": {
      "lat": 12.3817,
      "lng": 79.84536
    },
    "Madurantakam": {
      "lat": 12.50818,
      "lng": 79.88823
    },
    "Pallavaram": {
      "lat": 12.96547,
      "lng": 80.14512
    },
    "Tiruporur": {
      "lat": 12.7259,
      "lng": 80.18954
    },
    "Vandalur": {
      "lat": 12.8924,
      "lng": 80.08079
    }
  },
  "Chennai": {
    "Alandur": {
      "lat": 12.99851,
      "lng": 80.19534
    },
    "Ambattur": {
      "lat": 13.11387,
      "lng": 80.14737
    },
    "Aminjikarai": {
      "lat": 13.07779,
      "lng": 80.2232
    },
    "Madhavaram": {
      "lat": 13.16972,
      "lng": 80.21527
    },
    "Mylapore": {
      "lat": 13.02917,
      "lng": 80.27083
    },
    "Perambur": {
      "lat": 13.10683,
      "lng": 80.24527
    },
    "Purasawalkam": {
      "lat": 13.10683,
      "lng": 80.24527
    },
    "Sholinganallur": {
      "lat": 12.88996,
      "lng": 80.23127
    },
    "Maduravoyal": {
      "lat": 13.0675,
      "lng": 80.1632
    },
    "Tondiarpet": {
      "lat": 13.08371,
      "lng": 80.27084
    },
    "Guindy": {
      "lat": 13.00806,
      "lng": 80.21944
    },
    "Egmore": {
      "lat": 13.07167,
      "lng": 80.25556
    },
    "Tiruvottiyur": {
      "lat": 13.15823,
      "lng": 80.30181
    },
    "Mambalam": {
      "lat": 13.03889,
      "lng": 80.22583
    },
    "Ayanavaram": {
      "lat": 13.09611,
      "lng": 80.235
    },
    "Kolathur": {
      "lat": 13.12365,
      "lng": 80.21288
    },
    "Velachery": {
      "lat": 12.97726,
      "lng": 80.22092
    }
  },
  "Coimbatore": {
    "Annur": {
      "lat": 11.23616,
      "lng": 77.10514
    },
    "Anaimalai": {
      "lat": 10.58303,
      "lng": 76.93441
    },
    "Perur": {
      "lat": 10.97819,
      "lng": 76.91897
    },
    "Madukkarai": {
      "lat": 10.90568,
      "lng": 76.96344
    },
    "Sulur": {
      "lat": 11.02973,
      "lng": 77.12241
    },
    "Kinathukadavu": {
      "lat": 10.82248,
      "lng": 77.01962
    },
    "Mettupalayam": {
      "lat": 11.29971,
      "lng": 76.93485
    },
    "Coimbatore South": {
      "lat": 11.00555,
      "lng": 76.96612
    },
    "Pollachi": {
      "lat": 10.65825,
      "lng": 77.0085
    },
    "Valparai": {
      "lat": 10.35872,
      "lng": 76.94697
    },
    "Coimbatore North": {
      "lat": 11.00555,
      "lng": 76.96612
    }
  },
  "Cuddalore": {
    "Chidambaram": {
      "lat": 11.39933,
      "lng": 79.69144
    },
    "Kurinjipadi": {
      "lat": 11.56327,
      "lng": 79.57749
    },
    "Cuddalore": {
      "lat": 11.75617,
      "lng": 79.76693
    },
    "Kattumannarkoil": {
      "lat": 11.27631,
      "lng": 79.55784
    },
    "Panruti": {
      "lat": 11.77662,
      "lng": 79.55269
    },
    "Srimushnam": {
      "lat": 11.40118,
      "lng": 79.40384
    },
    "Vriddhachalam": {
      "lat": 11.47787,
      "lng": 79.38138
    },
    "Veppur": {
      "lat": 11.52773,
      "lng": 79.12714
    },
    "Bhuvanagiri": {
      "lat": 11.49794,
      "lng": 79.6637
    },
    "Thittakudi": {
      "lat": 11.3744,
      "lng": 79.11414
    }
  },
  "Dharmapuri": {
    "Nallampalli": {
      "lat": 12.05747,
      "lng": 78.11811
    },
    "Dharmapuri": {
      "lat": 12.1277,
      "lng": 78.15794
    },
    "Harur": {
      "lat": 12.05267,
      "lng": 78.48023
    },
    "Pennagaram": {
      "lat": 12.13433,
      "lng": 77.89525
    },
    "Karimangalam": {
      "lat": 12.30701,
      "lng": 78.18538
    },
    "Pappireddipatti": {
      "lat": 11.91382,
      "lng": 78.36711
    },
    "Palacode": {
      "lat": 12.30412,
      "lng": 78.07288
    }
  },
  "Dindigul": {
    "Kodaikanal": {
      "lat": 10.23668,
      "lng": 77.48915
    },
    "Natham": {
      "lat": 10.22776,
      "lng": 78.22969
    },
    "Dindigul East": {
      "lat": 10.36896,
      "lng": 77.98036
    },
    "Nilakottai": {
      "lat": 10.165,
      "lng": 77.85024
    },
    "Dindigul West": {
      "lat": 10.36896,
      "lng": 77.98036
    },
    "Oddanchatram": {
      "lat": 10.48013,
      "lng": 77.74977
    },
    "Palani": {
      "lat": 10.45034,
      "lng": 77.5209
    },
    "Vedasandur": {
      "lat": 10.53102,
      "lng": 77.95019
    },
    "Guziliyamparai": {
      "lat": 10.7435,
      "lng": 77.9563
    },
    "Athoor": {
      "lat": 10.29626,
      "lng": 77.82511
    }
  },
  "Erode": {
    "Anthiyur": {
      "lat": 11.57506,
      "lng": 77.59043
    },
    "Bhavani": {
      "lat": 11.44553,
      "lng": 77.68215
    },
    "Gobichettipalayam": {
      "lat": 11.45496,
      "lng": 77.4422
    },
    "Erode": {
      "lat": 11.3428,
      "lng": 77.72741
    },
    "Kodumudi": {
      "lat": 11.07751,
      "lng": 77.88363
    },
    "Modakurichi": {
      "lat": 11.23292,
      "lng": 77.77936
    },
    "Nambiyur": {
      "lat": 11.35811,
      "lng": 77.32115
    },
    "Perundurai": {
      "lat": 11.27564,
      "lng": 77.58794
    },
    "Sathyamangalam": {
      "lat": 11.50526,
      "lng": 77.23826
    },
    "Thalavadi": {
      "lat": 11.66454,
      "lng": 77.04503
    }
  },
  "Kallakurichi": {
    "Ulundurpet": {
      "lat": 11.69099,
      "lng": 79.2873
    },
    "Sankarapuram": {
      "lat": 11.89032,
      "lng": 78.91454
    },
    "Chinnasalem": {
      "lat": 11.63422,
      "lng": 78.87412
    },
    "Kallakurichi": {
      "lat": 11.73379,
      "lng": 78.95925
    },
    "Tirukoilur": {
      "lat": 11.9073,
      "lng": 79.13817
    },
    "Kalvarayan Hills": {
      "lat": 11.81988,
      "lng": 78.72129
    }
  },
  "Kanchipuram": {
    "Kanchipuram": {
      "lat": 12.83515,
      "lng": 79.70006
    },
    "Sriperumbudur": {
      "lat": 12.96763,
      "lng": 79.94197
    },
    "Walajabad": {
      "lat": 12.79041,
      "lng": 79.82358
    },
    "Kundrathur": {
      "lat": 12.91494,
      "lng": 80.04073
    },
    "Uthiramerur": {
      "lat": 12.64943,
      "lng": 79.78057
    }
  },
  "Kanyakumari": {
    "Killiyoor": {
      "lat": 8.30812,
      "lng": 77.22144
    },
    "Thiruvattar": {
      "lat": 8.33069,
      "lng": 77.26732
    },
    "Vilavancode": {
      "lat": 8.3129,
      "lng": 77.2048
    },
    "Agasteeswaram": {
      "lat": 8.17999,
      "lng": 77.42493
    },
    "Kalkulam": {
      "lat": 8.24723,
      "lng": 77.31498
    },
    "Thovalai": {
      "lat": 8.2312,
      "lng": 77.506
    }
  },
  "Karur": {
    "Kulithalai": {
      "lat": 10.94043,
      "lng": 78.42073
    },
    "Kadavur": {
      "lat": 10.5932,
      "lng": 78.19074
    },
    "Karur": {
      "lat": 10.95771,
      "lng": 78.08095
    },
    "Aravakurichi": {
      "lat": 10.77598,
      "lng": 77.90869
    },
    "Krishnarayapuram": {
      "lat": 10.95628,
      "lng": 78.28308
    },
    "Pugalur": {
      "lat": 11.07401,
      "lng": 78.02095
    },
    "Manmangalam": {
      "lat": 11.02612,
      "lng": 78.06381
    }
  },
  "Krishnagiri": {
    "Bargur": {
      "lat": 12.53899,
      "lng": 78.36516
    },
    "Hosur": {
      "lat": 12.75904,
      "lng": 77.83613
    },
    "Krishnagiri": {
      "lat": 12.51921,
      "lng": 78.21382
    },
    "Pochampalli": {
      "lat": 12.33279,
      "lng": 78.3678
    },
    "Shoolagiri": {
      "lat": 12.66447,
      "lng": 78.01336
    },
    "Anchetty": {
      "lat": 12.35407,
      "lng": 77.72196
    },
    "Uthangarai": {
      "lat": 12.27528,
      "lng": 78.49388
    },
    "Denkanikottai": {
      "lat": 12.52709,
      "lng": 77.79262
    }
  },
  "Madurai": {
    "Kalligudi": {
      "lat": 9.72256,
      "lng": 77.97824
    },
    "Madurai East": {
      "lat": 9.919,
      "lng": 78.11953
    },
    "Madurai South": {
      "lat": 9.919,
      "lng": 78.11953
    },
    "Melur": {
      "lat": 10.03241,
      "lng": 78.3393
    },
    "Madurai West": {
      "lat": 9.919,
      "lng": 78.11953
    },
    "Peraiyur": {
      "lat": 9.73579,
      "lng": 77.78955
    },
    "Thirumangalam": {
      "lat": 9.82307,
      "lng": 77.98381
    },
    "Usilampatti": {
      "lat": 10.01504,
      "lng": 78.15881
    },
    "Madurai North": {
      "lat": 9.919,
      "lng": 78.11953
    },
    "Vadipatti": {
      "lat": 10.08481,
      "lng": 77.96113
    },
    "Thirupparankundram": {
      "lat": 9.88003,
      "lng": 78.06393
    }
  },
  "Mayiladuthurai": {
    "Mayiladuthurai": {
      "lat": 11.10354,
      "lng": 79.655
    },
    "Kuthalam": {
      "lat": 11.07431,
      "lng": 79.56222
    },
    "Sirkazhi": {
      "lat": 11.23725,
      "lng": 79.73585
    },
    "Tharangambadi": {
      "lat": 11.02764,
      "lng": 79.85425
    }
  },
  "Nagapattinam": {
    "Nagapattinam": {
      "lat": 10.76377,
      "lng": 79.84313
    },
    "Kilvelur": {
      "lat": 10.76721,
      "lng": 79.74186
    },
    "Thalainayar": {
      "lat": 10.5633,
      "lng": 79.77328
    },
    "Vedaranyam": {
      "lat": 10.42795,
      "lng": 79.74896
    }
  },
  "Namakkal": {
    "Namakkal": {
      "lat": 11.21774,
      "lng": 78.16864
    },
    "Kumarapalayam": {
      "lat": 11.44495,
      "lng": 77.71102
    },
    "Mohanur": {
      "lat": 11.05936,
      "lng": 78.13965
    },
    "Paramathi Velur": {
      "lat": 11.1916,
      "lng": 77.9563
    },
    "Rasipuram": {
      "lat": 11.46009,
      "lng": 78.18635
    },
    "Tiruchengode": {
      "lat": 11.38016,
      "lng": 77.89444
    },
    "Kollimalai": {
      "lat": 11.3297,
      "lng": 78.3933
    },
    "Senthamangalam": {
      "lat": 11.282,
      "lng": 78.2348
    }
  },
  "Nilgiris": {
    "Kotagiri": {
      "lat": 11.42348,
      "lng": 76.86363
    },
    "Kundah": {
      "lat": 11.26279,
      "lng": 76.63335
    },
    "Pandalur": {
      "lat": 11.49079,
      "lng": 76.33919
    },
    "Udhagamandalam": {
      "lat": 11.4134,
      "lng": 76.69521
    },
    "Gudalur": {
      "lat": 11.52073,
      "lng": 76.48141
    },
    "Coonoor": {
      "lat": 11.34979,
      "lng": 76.79375
    }
  },
  "Perambalur": {
    "Kunnam": {
      "lat": 11.23122,
      "lng": 79.0211
    },
    "Perambalur": {
      "lat": 11.23333,
      "lng": 78.88333
    },
    "Alathur": {
      "lat": 11.13592,
      "lng": 78.84523
    },
    "Veppanthattai": {
      "lat": 11.3399,
      "lng": 78.82191
    }
  },
  "Pudukkottai": {
    "Alangudi": {
      "lat": 10.3606,
      "lng": 78.98492
    },
    "Gandarvakottai": {
      "lat": 10.57283,
      "lng": 79.01476
    },
    "Iluppur": {
      "lat": 10.51347,
      "lng": 78.62357
    },
    "Karambakudi": {
      "lat": 10.8582,
      "lng": 79.26628
    },
    "Manamelkudi": {
      "lat": 10.04433,
      "lng": 79.22988
    },
    "Pudukkottai": {
      "lat": 10.38128,
      "lng": 78.82141
    },
    "Aranthangi": {
      "lat": 10.16865,
      "lng": 78.99279
    },
    "Kulathur": {
      "lat": 10.55779,
      "lng": 78.7814
    },
    "Ponnamaravathi": {
      "lat": 10.31391,
      "lng": 78.60507
    },
    "Avadaiyarkoil": {
      "lat": 10.07478,
      "lng": 79.0437
    },
    "Thirumayam": {
      "lat": 10.24494,
      "lng": 78.74639
    },
    "Tiruvarankulam": {
      "lat": 10.35626,
      "lng": 78.8744
    }
  },
  "Ramanathapuram": {
    "Kadaladi": {
      "lat": 9.22327,
      "lng": 78.49663
    },
    "Kamuthi": {
      "lat": 9.40732,
      "lng": 78.37337
    },
    "Mudukulathur": {
      "lat": 9.34169,
      "lng": 78.51388
    },
    "Ramanathapuram": {
      "lat": 9.37158,
      "lng": 78.83077
    },
    "Rameswaram": {
      "lat": 9.27407,
      "lng": 79.29112
    },
    "Tiruvadanai": {
      "lat": 9.78408,
      "lng": 78.91724
    },
    "R.S. Mangalam": {
      "lat": 9.63702,
      "lng": 78.8469
    },
    "Paramakudi": {
      "lat": 9.48672,
      "lng": 78.67227
    }
  },
  "Ranipet": {
    "Arcot": {
      "lat": 12.90955,
      "lng": 79.32765
    },
    "Arakkonam": {
      "lat": 13.08449,
      "lng": 79.67053
    },
    "Kalavai": {
      "lat": 12.77029,
      "lng": 79.41999
    },
    "Nemili": {
      "lat": 12.97833,
      "lng": 79.61722
    },
    "Ranipet": {
      "lat": 12.92471,
      "lng": 79.33331
    },
    "Walajah": {
      "lat": 12.92547,
      "lng": 79.36379
    }
  },
  "Salem": {
    "Edappadi": {
      "lat": 11.43589,
      "lng": 78.657
    },
    "Gangavalli": {
      "lat": 11.49828,
      "lng": 78.64966
    },
    "Attur": {
      "lat": 12.0416,
      "lng": 78.34168
    },
    "Kadayampatti": {
      "lat": 11.45881,
      "lng": 77.67603
    },
    "Mettur": {
      "lat": 11.78796,
      "lng": 77.8008
    },
    "Pethanaickenpalayam": {
      "lat": 11.65104,
      "lng": 78.50872
    },
    "Omalur": {
      "lat": 11.74099,
      "lng": 78.04559
    },
    "Salem": {
      "lat": 11.65376,
      "lng": 78.15538
    },
    "Sankagiri": {
      "lat": 11.47599,
      "lng": 77.86637
    },
    "Yercaud": {
      "lat": 11.77599,
      "lng": 78.20927
    },
    "Salem South": {
      "lat": 11.65376,
      "lng": 78.15538
    },
    "Salem West": {
      "lat": 11.65376,
      "lng": 78.15538
    },
    "Vazhapadi": {
      "lat": 11.65541,
      "lng": 78.40117
    }
  },
  "Sivaganga": {
    "Devakottai": {
      "lat": 9.94704,
      "lng": 78.8233
    },
    "Manamadurai": {
      "lat": 9.67318,
      "lng": 78.47096
    },
    "Singampunari": {
      "lat": 10.1862,
      "lng": 78.415
    },
    "Sivaganga": {
      "lat": 9.84701,
      "lng": 78.48358
    },
    "Ilaiyangudi": {
      "lat": 9.627,
      "lng": 78.6258
    },
    "Kalaiyarkoil": {
      "lat": 9.84407,
      "lng": 78.63799
    },
    "Thirupuvanam": {
      "lat": 9.853,
      "lng": 78.2713
    },
    "Tirupathur": {
      "lat": 10.13,
      "lng": 78.62
    }
  },
  "Tenkasi": {
    "Alangulam": {
      "lat": 8.86404,
      "lng": 77.49937
    },
    "Kadayanallur": {
      "lat": 9.07277,
      "lng": 77.34152
    },
    "Sankarankovil": {
      "lat": 9.17048,
      "lng": 77.54107
    },
    "Shenkottai": {
      "lat": 8.97741,
      "lng": 77.24633
    },
    "Tenkasi": {
      "lat": 8.96003,
      "lng": 77.31525
    },
    "Sivagiri": {
      "lat": 9.34461,
      "lng": 77.42911
    },
    "Veerakeralamputhur": {
      "lat": 8.9365,
      "lng": 77.449
    },
    "Thiruvengadam": {
      "lat": 9.26038,
      "lng": 77.67385
    }
  },
  "Thanjavur": {
    "Budalur": {
      "lat": 10.79543,
      "lng": 78.9793
    },
    "Kumbakonam": {
      "lat": 10.96209,
      "lng": 79.39124
    },
    "Orathanadu": {
      "lat": 10.62324,
      "lng": 79.25494
    },
    "Papanasam": {
      "lat": 10.92687,
      "lng": 79.27056
    },
    "Pattukkottai": {
      "lat": 10.42358,
      "lng": 79.31949
    },
    "Peravurani": {
      "lat": 10.29035,
      "lng": 79.20156
    },
    "Thiruvaiyaru": {
      "lat": 10.88405,
      "lng": 79.10362
    },
    "Thanjavur": {
      "lat": 10.7224,
      "lng": 79.1016
    },
    "Thiruvidaimarudur": {
      "lat": 11.07418,
      "lng": 79.47516
    }
  },
  "Theni": {
    "Bodinayakanur": {
      "lat": 10.01171,
      "lng": 77.34976
    },
    "Periyakulam": {
      "lat": 10.1244,
      "lng": 77.49947
    },
    "Theni": {
      "lat": 10.01115,
      "lng": 77.47772
    },
    "Uthamapalayam": {
      "lat": 9.80701,
      "lng": 77.32718
    },
    "Andipatti": {
      "lat": 9.80336,
      "lng": 77.5269
    }
  },
  "Thoothukudi": {
    "Eral": {
      "lat": 8.62584,
      "lng": 78.02282
    },
    "Kovilpatti": {
      "lat": 9.17167,
      "lng": 77.86989
    },
    "Sathankulam": {
      "lat": 8.44164,
      "lng": 77.91349
    },
    "Ettayapuram": {
      "lat": 9.18061,
      "lng": 78.02305
    },
    "Thoothukudi": {
      "lat": 8.76735,
      "lng": 78.13425
    },
    "Ottapidaram": {
      "lat": 8.90754,
      "lng": 78.02173
    },
    "Tiruchendur": {
      "lat": 8.49725,
      "lng": 78.11906
    },
    "Kayathar": {
      "lat": 8.94795,
      "lng": 77.77245
    },
    "Srivaikundam": {
      "lat": 8.62476,
      "lng": 78.0088
    },
    "Vilathikulam": {
      "lat": 9.16818,
      "lng": 78.19969
    }
  },
  "Tiruchirappalli": {
    "Lalgudi": {
      "lat": 10.87419,
      "lng": 78.81935
    },
    "Manapparai": {
      "lat": 10.60772,
      "lng": 78.42582
    },
    "Thiruverumbur": {
      "lat": 10.78152,
      "lng": 78.7828
    },
    "Marungapuri": {
      "lat": 10.43629,
      "lng": 78.41086
    },
    "Srirangam": {
      "lat": 10.85733,
      "lng": 78.69713
    },
    "Musiri": {
      "lat": 10.95299,
      "lng": 78.44427
    },
    "Thuraiyur": {
      "lat": 11.14805,
      "lng": 78.59911
    },
    "Tiruchirappalli East": {
      "lat": 10.76536,
      "lng": 78.70972
    },
    "Tiruchirappalli West": {
      "lat": 10.76536,
      "lng": 78.70972
    },
    "Manachanallur": {
      "lat": 10.91141,
      "lng": 78.69984
    }
  },
  "Tirunelveli": {
    "Ambasamudram": {
      "lat": 8.71068,
      "lng": 77.4519
    },
    "Cheranmahadevi": {
      "lat": 8.67547,
      "lng": 77.56957
    },
    "Manur": {
      "lat": 8.8547,
      "lng": 77.655
    },
    "Nanguneri": {
      "lat": 8.49326,
      "lng": 77.65806
    },
    "Tirunelveli": {
      "lat": 8.72779,
      "lng": 77.69661
    },
    "Radhapuram": {
      "lat": 8.27044,
      "lng": 77.68613
    },
    "Palayamkottai": {
      "lat": 8.71987,
      "lng": 77.73713
    },
    "Thisayanvilai": {
      "lat": 8.33557,
      "lng": 77.86682
    }
  },
  "Tirupathur": {
    "Ambur": {
      "lat": 12.79163,
      "lng": 78.71644
    },
    "Natrampalli": {
      "lat": 12.59203,
      "lng": 78.51163
    },
    "Vaniyambadi": {
      "lat": 12.68162,
      "lng": 78.62014
    },
    "Tirupathur": {
      "lat": 12.49201,
      "lng": 78.55533
    }
  },
  "Tiruppur": {
    "Dharapuram": {
      "lat": 10.73196,
      "lng": 77.52924
    },
    "Kangeyam": {
      "lat": 11.00271,
      "lng": 77.56174
    },
    "Avinashi": {
      "lat": 11.19297,
      "lng": 77.26865
    },
    "Madathukulam": {
      "lat": 10.55869,
      "lng": 77.36597
    },
    "Palladam": {
      "lat": 10.99175,
      "lng": 77.28633
    },
    "Tiruppur North": {
      "lat": 11.11541,
      "lng": 77.35456
    },
    "Tiruppur South": {
      "lat": 11.11541,
      "lng": 77.35456
    },
    "Oothukuli": {
      "lat": 11.1697,
      "lng": 77.4547
    },
    "Udumalaipettai": {
      "lat": 10.58409,
      "lng": 77.24592
    }
  },
  "Tiruvallur": {
    "Avadi": {
      "lat": 13.11559,
      "lng": 80.10356
    },
    "Ponneri": {
      "lat": 13.3323,
      "lng": 80.19616
    },
    "Pallipattu": {
      "lat": 13.3386,
      "lng": 79.44489
    },
    "Poonamallee": {
      "lat": 13.04888,
      "lng": 80.11488
    },
    "Tiruvallur": {
      "lat": 13.14376,
      "lng": 79.90889
    },
    "Gummidipoondi": {
      "lat": 13.411,
      "lng": 80.117
    },
    "R.K. Pet": {
      "lat": 13.15209,
      "lng": 79.43175
    },
    "Tiruttani": {
      "lat": 13.17756,
      "lng": 79.61151
    },
    "Uthukottai": {
      "lat": 13.16275,
      "lng": 79.89032
    }
  },
  "Tiruvannamalai": {
    "Cheyyar": {
      "lat": 12.59488,
      "lng": 79.38228
    },
    "Kalasapakkam": {
      "lat": 12.43398,
      "lng": 79.10048
    },
    "Polur": {
      "lat": 12.51217,
      "lng": 79.12405
    },
    "Tiruvannamalai": {
      "lat": 12.22662,
      "lng": 79.07461
    },
    "Vandavasi": {
      "lat": 12.50429,
      "lng": 79.60556
    },
    "Vembakkam": {
      "lat": 12.3196,
      "lng": 79.51585
    },
    "Arani": {
      "lat": 12.6677,
      "lng": 79.28528
    },
    "Chetpet": {
      "lat": 12.46624,
      "lng": 79.35073
    },
    "Jamunamarathur": {
      "lat": 12.5973,
      "lng": 78.8878
    },
    "Kilpennathur": {
      "lat": 12.21772,
      "lng": 79.1879
    },
    "Thandarampattu": {
      "lat": 12.154,
      "lng": 78.947
    }
  },
  "Tiruvarur": {
    "Kodavasal": {
      "lat": 10.86163,
      "lng": 79.47965
    },
    "Koothanallur": {
      "lat": 10.7199,
      "lng": 79.5157
    },
    "Nannilam": {
      "lat": 10.87933,
      "lng": 79.61062
    },
    "Needamangalam": {
      "lat": 10.77378,
      "lng": 79.41875
    },
    "Thiruthuraipoondi": {
      "lat": 10.52819,
      "lng": 79.63268
    },
    "Tiruvarur": {
      "lat": 10.77269,
      "lng": 79.6368
    },
    "Mannargudi": {
      "lat": 10.66626,
      "lng": 79.45064
    },
    "Valangaiman": {
      "lat": 10.89012,
      "lng": 79.39322
    }
  },
  "Vellore": {
    "Gudiyatham": {
      "lat": 12.94601,
      "lng": 78.87377
    },
    "Katpadi": {
      "lat": 12.96951,
      "lng": 79.14552
    },
    "Vellore": {
      "lat": 12.91137,
      "lng": 79.13044
    },
    "Anaicut": {
      "lat": 12.8764,
      "lng": 78.9883
    },
    "K.V. Kuppam": {
      "lat": 12.9612,
      "lng": 78.9228
    },
    "Pernambut": {
      "lat": 12.93667,
      "lng": 78.71875
    }
  },
  "Viluppuram": {
    "Gingee": {
      "lat": 12.25282,
      "lng": 79.41727
    },
    "Kandachipuram": {
      "lat": 12.03586,
      "lng": 79.29888
    },
    "Marakkanam": {
      "lat": 12.19214,
      "lng": 79.94193
    },
    "Melmalaiyanur": {
      "lat": 12.33964,
      "lng": 79.32559
    },
    "Tindivanam": {
      "lat": 12.234,
      "lng": 79.65551
    },
    "Vanur": {
      "lat": 12.0279,
      "lng": 79.73276
    },
    "Vikravandi": {
      "lat": 12.0369,
      "lng": 79.54595
    },
    "Viluppuram": {
      "lat": 11.94259,
      "lng": 79.49506
    }
  },
  "Virudhunagar": {
    "Kariapatti": {
      "lat": 9.67505,
      "lng": 78.09992
    },
    "Rajapalayam": {
      "lat": 9.45296,
      "lng": 77.55335
    },
    "Sattur": {
      "lat": 9.35592,
      "lng": 77.92457
    },
    "Sivakasi": {
      "lat": 9.44999,
      "lng": 77.79797
    },
    "Srivilliputhur": {
      "lat": 9.51272,
      "lng": 77.63369
    },
    "Tiruchuli": {
      "lat": 9.53533,
      "lng": 78.20051
    },
    "Vembakottai": {
      "lat": 9.33333,
      "lng": 77.76667
    },
    "Watrap": {
      "lat": 9.63638,
      "lng": 77.63875
    },
    "Aruppukottai": {
      "lat": 9.58006,
      "lng": 77.9554
    },
    "Virudhunagar": {
      "lat": 9.58221,
      "lng": 77.95411
    }
  }
};

const EXTRA_CENTERS = [
  {
    "id": "chennai-esevai-nanganallur-gcc",
    "name": "Chennai Corporation e-Sevai Centre — Nanganallur / Alandur",
    "type": "esevai",
    "typeLabel": "e-Sevai Center",
    "district": "Chennai",
    "taluk": "Alandur",
    "address": "Greater Chennai Corporation e-Sevai Counter, Alandur / Nanganallur, Chennai - 600061",
    "pincode": "600061",
    "lat": 12.97847,
    "lng": 80.18586,
    "hours": "Mon–Sat, 9:30 AM – 5:30 PM",
    "phone": "1800-425-1333",
    "portalUrl": "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    "services": [
      "Income Certificate",
      "Community Certificate",
      "Birth & Death Certificates",
      "Magalir Urimai Support"
    ]
  },
  {
    "id": "chennai-tribal-welfare-dept",
    "name": "Directorate of Tribal Welfare — Tamil Nadu HQ",
    "type": "welfare_office",
    "typeLabel": "Welfare Dept Office",
    "department": "Adi Dravidar & Tribal Welfare",
    "district": "Chennai",
    "taluk": "Mylapore",
    "address": "Ezhilagam Campus, Chepauk, Chennai - 600005",
    "pincode": "600005",
    "lat": 13.0632,
    "lng": 80.28287,
    "hours": "Mon–Fri, 10:00 AM – 5:45 PM",
    "phone": "1100",
    "portalUrl": "https://www.tntribalwelfare.tn.gov.in/",
    "services": [
      "ST Community Certificate Verification",
      "Tribal Scholarships",
      "Forest & Housing Welfare"
    ]
  },
  {
    "id": "madurai-tahdco-office",
    "name": "TAHDCO — Tamil Nadu Adi Dravidar Housing & Development Corp (Madurai)",
    "type": "welfare_office",
    "typeLabel": "Welfare Dept Office",
    "department": "Adi Dravidar, Tribal, BC & MBC Welfare",
    "district": "Madurai",
    "taluk": "Madurai North",
    "address": "TAHDCO District Office, KK Nagar / Alagar Kovil Road, Madurai - 625020",
    "pincode": "625020",
    "lat": 9.94292,
    "lng": 78.1423,
    "hours": "Mon–Fri, 10:00 AM – 5:45 PM",
    "phone": "1100",
    "portalUrl": "https://tahdco.com/",
    "services": [
      "TAHDCO Entrepreneur Subsidy",
      "Youth Skill & Loan Assistance",
      "SC/ST Welfare Schemes"
    ]
  },
  {
    "id": "salem-mettur-subcollector",
    "name": "Sub-Collector / RDO Office — Mettur Dam",
    "type": "district_office",
    "typeLabel": "District Office",
    "district": "Salem",
    "taluk": "Mettur",
    "address": "Sub-Collector Office Complex, Mettur Dam, Salem - 636401",
    "pincode": "636401",
    "lat": 11.79454,
    "lng": 77.80333,
    "hours": "Mon–Fri, 10:00 AM – 5:45 PM",
    "phone": "1100",
    "portalUrl": "https://salem.nic.in/",
    "services": [
      "ST/SC Community Certificate",
      "Revenue Appeals",
      "RDO Verification"
    ]
  },
  {
    "id": "tiruvarur-esevai-nannilam",
    "name": "TN e-Sevai Centre — Nannilam / Tiruvarur",
    "type": "esevai",
    "typeLabel": "e-Sevai Center",
    "district": "Tiruvarur",
    "taluk": "Nannilam",
    "address": "Arasu e-Sevai Centre, Nannilam Main Road, Tiruvarur - 610105",
    "pincode": "610105",
    "lat": 10.90578,
    "lng": 79.73589,
    "hours": "Mon–Sat, 9:30 AM – 5:30 PM",
    "phone": "1800-425-1333",
    "portalUrl": "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    "services": [
      "Income Certificate",
      "Community Certificate",
      "Patta / Chitta Extract",
      "Pension Registration"
    ]
  },
  {
    "id": "chengalpattu-tambaram-esevai",
    "name": "Arasu e-Sevai & Tambaram Municipal Service Centre",
    "type": "esevai",
    "typeLabel": "e-Sevai Center",
    "district": "Chengalpattu",
    "taluk": "Tambaram",
    "address": "Tambaram Municipal Office Campus, GST Road, Tambaram, Chengalpattu - 600045",
    "pincode": "600045",
    "lat": 12.92421,
    "lng": 80.12779,
    "hours": "Mon–Sat, 9:30 AM – 5:30 PM",
    "phone": "1800-425-1333",
    "portalUrl": "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    "services": [
      "Income & Nativity Certificates",
      "Municipal Services",
      "Pension & Ration Support"
    ]
  },
  {
    "id": "vellore-social-defence",
    "name": "Department of Social Defence — Vellore",
    "type": "welfare_office",
    "typeLabel": "Welfare Dept Office",
    "department": "Social Welfare & Women Empowerment",
    "district": "Vellore",
    "taluk": "Vellore",
    "address": "Department of Social Defence Office, Vellore - 632001",
    "pincode": "632001",
    "lat": 12.89533,
    "lng": 79.12821,
    "hours": "Mon–Fri, 10:00 AM – 5:45 PM",
    "phone": "1800-425-4335",
    "portalUrl": "https://www.tnsocialwelfare.tn.gov.in/",
    "services": [
      "Child Protection & Welfare",
      "Women Empowerment",
      "Social Security Support"
    ]
  },
  {
    "id": "krishnagiri-hosur-corp",
    "name": "Hosur City Municipal Corporation & e-Sevai Hub",
    "type": "esevai",
    "typeLabel": "e-Sevai Center",
    "district": "Krishnagiri",
    "taluk": "Hosur",
    "address": "Hosur Municipal Corporation Building, Bagalur Road, Hosur - 635109",
    "pincode": "635109",
    "lat": 12.75904,
    "lng": 77.83613,
    "hours": "Mon–Sat, 9:30 AM – 5:30 PM",
    "phone": "1800-425-1333",
    "portalUrl": "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
    "services": [
      "Income Certificate",
      "Community Certificate",
      "Property & Civic Certificates"
    ]
  },
  {
    "id": "thanjavur-old-collectorate",
    "name": "Thanjavur Revenue & Old Collectorate Complex",
    "type": "district_office",
    "typeLabel": "District Office",
    "district": "Thanjavur",
    "taluk": "Thanjavur",
    "address": "Collector Office Road, Manambuchavadi, Thanjavur - 613001",
    "pincode": "613001",
    "lat": 10.78269,
    "lng": 79.13688,
    "hours": "Mon–Fri, 10:00 AM – 5:45 PM",
    "phone": "1100",
    "portalUrl": "https://thanjavur.nic.in/",
    "services": [
      "Revenue & Treasury Services",
      "Certificate Verification",
      "Farmer Grievance Cell"
    ]
  }
];

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildCentersForAllDistricts() {
  const centers = [];

  for (const [district, meta] of Object.entries(DISTRICT_META)) {
    const districtUrl = `https://${meta.nic}.nic.in/`;
    const slug = meta.nic;

    centers.push({
      id: `${slug}-collectorate`,
      name: `${district} District Collectorate & Revenue Office`,
      type: "district_office",
      typeLabel: "District Office",
      district,
      taluk: district,
      address: `${meta.locality} - ${meta.pincode}`,
      pincode: meta.pincode,
      lat: meta.lat,
      lng: meta.lng,
      hours: "Mon–Fri, 10:00 AM – 5:45 PM",
      phone: "1100",
      portalUrl: districtUrl,
      services: [
        "District Administration & Grievance Cell",
        "Revenue & Housing Patta Services",
        "CMCHIS District Enrolment Kiosk",
        "Disaster Relief & Ration Grievances",
      ],
    });

    centers.push({
      id: `${slug}-esevai-hq`,
      name: `Arasu e-Sevai Centre — ${district} Collectorate`,
      type: "esevai",
      typeLabel: "e-Sevai Center",
      district,
      taluk: district,
      address: `e-Sevai Counter, ${meta.locality} - ${meta.pincode}`,
      pincode: meta.pincode,
      lat: meta.lat,
      lng: meta.lng,
      hours: "Mon–Sat, 9:30 AM – 5:30 PM",
      phone: "1800-425-1333",
      portalUrl: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
      services: [
        "Income & Community Certificates",
        "Nativity & First Graduate Certificates",
        "Kalaignar Magalir Urimai Support",
        "OAP / Widow / Disability Pension",
      ],
    });

    centers.push({
      id: `${slug}-dswo`,
      name: `District Social Welfare Office (DSWO) — ${district}`,
      type: "welfare_office",
      typeLabel: "Welfare Dept Office",
      department: "Social Welfare & Women Empowerment",
      district,
      taluk: district,
      address: `Social Welfare Wing, ${meta.locality} - ${meta.pincode}`,
      pincode: meta.pincode,
      lat: meta.lat,
      lng: meta.lng,
      hours: "Mon–Fri, 10:00 AM – 5:45 PM",
      phone: meta.dswoPhone || "1800-425-4335",
      portalUrl: "https://www.tnsocialwelfare.tn.gov.in/",
      services: [
        "Marriage Assistance Schemes",
        "Girl Child Protection Scheme",
        "Free Sewing Machine & Widow Welfare",
        "Pudhumai Penn / Women Hostels",
      ],
    });

    centers.push({
      id: `${slug}-adw-bcmbc`,
      name: `Adi Dravidar & BC/MBC Welfare Office — ${district}`,
      type: "welfare_office",
      typeLabel: "Welfare Dept Office",
      department: "Adi Dravidar, Tribal, BC & MBC Welfare",
      district,
      taluk: district,
      address: `ADW & BC/MBC Welfare Block, ${meta.locality} - ${meta.pincode}`,
      pincode: meta.pincode,
      lat: meta.lat,
      lng: meta.lng,
      hours: "Mon–Fri, 10:00 AM – 5:45 PM",
      phone: "1100",
      portalUrl: "https://www.tnadw.tn.gov.in/",
      services: [
        "SC/ST/BC/MBC Post-Matric Scholarships",
        "Free House Site Patta & Housing",
        "Student Hostel Admissions",
        "Education & Coaching Grants",
      ],
    });

    centers.push({
      id: `${slug}-ddawo`,
      name: `District Differently Abled Welfare Office — ${district}`,
      type: "welfare_office",
      typeLabel: "Welfare Dept Office",
      department: "Welfare of Differently Abled Persons",
      district,
      taluk: district,
      address: `DDAWO Office, ${meta.locality} - ${meta.pincode}`,
      pincode: meta.pincode,
      lat: meta.lat,
      lng: meta.lng,
      hours: "Mon–Fri, 10:00 AM – 5:45 PM",
      phone: "1800-425-0111",
      portalUrl: "https://scd.tn.gov.in/",
      services: [
        "UDID Card & Disability Certificate",
        "Maintenance & Unemployment Allowance",
        "Retrofitted Petrol Scooters & Assistive Aids",
        "PwD Marriage Assistance",
      ],
    });

    const taluks = TALUKS_BY_DISTRICT[district] || {};
    for (const [taluk, coords] of Object.entries(taluks)) {
      const tSlug = slugify(taluk);
      centers.push({
        id: `${slug}-esevai-${tSlug}`,
        name: `Arasu e-Sevai Centre — ${taluk} Taluk Office`,
        type: "esevai",
        typeLabel: "e-Sevai Center",
        district,
        taluk,
        address: `${taluk} Taluk Office Campus, ${district} District, Tamil Nadu`,
        pincode: meta.pincode,
        lat: coords.lat,
        lng: coords.lng,
        hours: "Mon–Sat, 9:30 AM – 5:30 PM",
        phone: "1800-425-1333",
        portalUrl: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
        services: [
          "Income Certificate",
          "Community Certificate",
          "Nativity & First Graduate Certificate",
          "OAP / Widow Pension",
        ],
      });

      centers.push({
        id: `${slug}-taluk-${tSlug}`,
        name: `${taluk} Taluk Office (Tahsildar & Revenue Desk)`,
        type: "district_office",
        typeLabel: "District Office",
        district,
        taluk,
        address: `Taluk Office, ${taluk}, ${district} District, Tamil Nadu`,
        pincode: meta.pincode,
        lat: coords.lat,
        lng: coords.lng,
        hours: "Mon–Fri, 10:00 AM – 5:45 PM",
        phone: "1100",
        portalUrl: districtUrl,
        services: [
          "Revenue & Patta Transfer",
          "Legal Heir & Residence Certificates",
          "Social Security Pension Verification",
          "Grievance Redressal",
        ],
      });
    }
  }

  for (const z of GCC_ZONES) {
    centers.push({
      id: `chennai-gcc-${slugify(z.zone)}`,
      name: `Arasu e-Sevai Centre — GCC ${z.zone}`,
      type: "esevai",
      typeLabel: "e-Sevai Center",
      district: "Chennai",
      taluk: z.zone.split(" - ")[1] || "Chennai",
      address: z.address,
      pincode: z.pincode,
      lat: z.lat,
      lng: z.lng,
      hours: "Mon–Sat, 9:30 AM – 5:30 PM",
      phone: "1800-425-1333",
      portalUrl: "https://www.tnesevai.tn.gov.in/Citizen/PortalLogin.aspx",
      services: [
        "Income & Community Certificates",
        "Birth / Death & Nativity Certificates",
        "Ration Card & Magalir Urimai Help",
        "Greater Chennai Citizen Services",
      ],
    });
  }

  return [...EXTRA_CENTERS, ...centers];
}

const SERVICE_CENTERS = buildCentersForAllDistricts();

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

function findNearestDistrict(lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const [district, meta] of Object.entries(DISTRICT_META)) {
    const d = haversineKm(lat, lng, meta.lat, meta.lng);
    if (d < bestDist) {
      bestDist = d;
      best = district;
    }
  }
  return best;
}

module.exports = {
  DISTRICT_META,
  SERVICE_CENTERS,
  haversineKm,
  findNearestDistrict,
};
