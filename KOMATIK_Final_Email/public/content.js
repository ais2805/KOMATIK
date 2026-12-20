export const stages = [
 {id:'materi',label:'Materi',name:'Bekal penjelajah',icon:'▤',color:'mint'},
 {id:'a1',label:'Aktivitas 1',name:'Memahami masalah',icon:'◈',color:'peach'},
 {id:'a2',label:'Aktivitas 2',name:'Menemukan pola',icon:'▥',color:'yellow'},
 {id:'a3',label:'Aktivitas 3',name:'Membuat aturan',icon:'◇',color:'lavender'},
 {id:'a4',label:'Aktivitas 4',name:'Menyusun langkah',icon:'↝',color:'blue'},
 {id:'kuis',label:'Kuis',name:'Tantangan bintang',icon:'☆',color:'yellow'},
 {id:'game',label:'Games',name:'Games Pulau Pola',icon:'⚑',color:'mint'},
 {id:'evaluasi',label:'Evaluasi',name:'Tunjukkan caramu',icon:'✎',color:'peach'}
];
export const quiz = [
 {q:'Bilangan berapa setelah 12?',pattern:'4, 8, 12, …',options:['14','16','18','20'],key:1,why:'Setiap langkah bertambah 4. Jadi 12 + 4 = 16.'},
 {q:'Bilangan berapa setelah 35?',pattern:'45, 40, 35, …',options:['25','40','30','34'],key:2,why:'Setiap langkah berkurang 5. Jadi 35 − 5 = 30.'},
 {q:'Bilangan berapa yang cocok di antara 3 dan 11?',pattern:'3, …, 11, 15',options:['5','8','9','7'],key:3,why:'Dari 11 ke 15 bertambah 4. Jadi, 3 + 4 = 7. Coba periksa, 7 + 4 = 11.'},
 {q:'Bilangan apa yang cocok di tengah?',pattern:'36, 30, …, 18',options:['24','26','20','28'],key:0,why:'Kurangi 6 setiap langkah: 36, 30, 24, 18.'},
 {q:'Apa yang kamu lakukan untuk mendapatkan bilangan berikutnya?',pattern:'7, 10, 13, 16',options:['Tambah 2','Kurang 3','Tambah 3','Tambah 7'],key:2,why:'10 − 7 = 3 dan 13 − 10 = 3, sehingga aturannya tambah 3.'},
 {q:'Bagaimana kamu tahu bahwa bilangannya selalu berkurang 4?',pattern:'24, 20, 16',options:['Karena semua angkanya genap','Karena 24 − 20 dan 20 − 16 sama-sama 4','Karena dimulai dari 24','Karena ada tiga bilangan'],key:1,why:'24 − 20 = 4 dan 20 − 16 = 4. Keduanya berkurang 4. Bilangan genap saja belum cukup untuk membuktikannya.'},
 {q:'Perbaiki satu bilangan agar selalu bertambah 5.',pattern:'5, 10, 16, 20',options:['Ganti 5 menjadi 6','Ganti 20 menjadi 21','Ganti 16 menjadi 15','Ganti 10 menjadi 11'],key:2,why:'Pola yang sesuai ialah 5, 10, 15, 20.'},
 {q:'Susun langkah mencari posisi keempat dari 8, 11, 14.',type:'order',items:['Simpulkan: posisi keempat adalah 17.','Periksa bahwa setiap perpindahan bertambah 3.','Mulai dari 8 pada posisi pertama.','Tambahkan 3 sampai posisi keempat.'],answer:[2,3,1,0],why:'Mulai dari 8, lalu tambahkan 3 hingga posisi keempat. Perubahan +3 boleh diperiksa sebelum atau sesudah melanjutkan pola. Kesimpulannya: posisi keempat adalah 17.'}
];
// Keep the original question order and answer options for saved sessions.
export const compactQuiz = quiz.slice(0,3);
export const classQuiz = [quiz[0],quiz[1],quiz[2],quiz[4],quiz[5]];
export const evaluation = [
 ['Mengajukan dugaan','Perhatikan pola 5, 9, 13. Menurutmu, berapa bilangan berikutnya? Apa yang membuatmu berpikir begitu?'],
 ['Mengajukan dugaan','Pada hari pertama ada 42 stiker. Pada hari kedua tersisa 36 stiker dan pada hari ketiga tersisa 30 stiker. Setiap hari, banyak stiker yang dipakai sama. Menurutmu, berapa banyak stiker yang tersisa pada hari ke-5? Jelaskan alasanmu.'],
 ['Menemukan pola atau hubungan','Perhatikan pola 8, 13, 18, 23. Apa yang berubah dari satu bilangan ke bilangan berikutnya? Jelaskan dengan membandingkan paling sedikit dua pasangan bilangan yang berurutan.'],
 ['Menemukan pola atau hubungan','Perhatikan pola 48, 41, …, 27. Bilangan berapa yang tepat untuk mengisi bagian yang kosong? Jelaskan perubahan dari 41 ke bilangan pilihanmu, lalu dari bilangan itu ke 27.'],
 ['Memberikan justifikasi','Perhatikan pola 7, 11, 15. Rani mengatakan bahwa bilangan berikutnya adalah 20. Apakah kamu setuju dengan Rani? Jelaskan alasanmu dengan melihat perubahan pada pola itu.'],
 ['Memberikan justifikasi','Bima mengisi bagian yang kosong pada pola 30, 25, 20, … dengan 15. Mengapa jawaban Bima sesuai dengan pola itu? Tunjukkan dengan dua perhitungan.'],
 ['Melakukan generalisasi','Perhatikan pola 3, 7, 11. Tuliskan aturan untuk melanjutkan pola itu. Gunakan aturanmu untuk mencari bilangan ke-7.'],
 ['Melakukan generalisasi','Perhatikan pola 60, 54, 48. Tuliskan aturan untuk melanjutkan pola itu. Gunakan aturanmu untuk mencari bilangan ke-8.'],
 ['Menarik kesimpulan','Baris pertama berisi 8 kursi, baris kedua 11 kursi, dan baris ketiga 14 kursi. Banyak kursi yang ditambahkan pada setiap baris selalu sama. Berapa banyak kursi pada baris ke-6? Tunjukkan caramu dan tuliskan kesimpulanmu.'],
 ['Menarik kesimpulan','Kotak pertama berisi 50 manik-manik, kotak kedua 45 manik-manik, dan kotak ketiga 40 manik-manik. Banyak manik-manik berkurang sama banyak dari satu kotak ke kotak berikutnya. Berapa banyak manik-manik di kotak ke-7? Tunjukkan caramu dan tuliskan kesimpulanmu.']
];
export const activityMeta = [
 {title:'Memahami masalah',ct:'Dekomposisi',place:'Taman Si KOMA',goal:'Lihat gambar pot dan pita. Coba tebak gambar berikutnya.',indicator:'Mengajukan dugaan',hint:'Apa yang sudah diketahui? Baris ke berapa yang ingin kita cari?'},
 {title:'Menemukan pola',ct:'Pengenalan pola',place:'Jembatan Pola',goal:'Bandingkan dua baris pot dan dua hari persediaan pita.',indicator:'Menemukan pola atau hubungan',hint:'Pasangkan pot yang sama. Hitung pot tambahan pada setiap baris.'},
 {title:'Membuat aturan',ct:'Abstraksi',place:'Gua Aturan',goal:'Pilih aturan yang cocok. Coba gunakan aturanmu.',indicator:'Memberikan justifikasi dan melakukan generalisasi',hint:'Coba aturanmu dari baris pertama ke baris kedua, lalu dari baris kedua ke baris ketiga.'},
 {title:'Menyusun langkah',ct:'Berpikir Algoritmik',place:'Mercusuar Pola',goal:'Lengkapi urutannya. Periksa lagi, lalu tulis hasilnya.',indicator:'Memberikan justifikasi terhadap langkah dan menarik kesimpulan',hint:'Baris pertama sudah ada. Untuk sampai baris kelima, berapa kali kamu perlu menambah?'}
];
export const missions = [
 {title:'Taman Informasi',icon:'♧',x:15,y:70,q:'Tiga baris pertama berisi 4, 7, dan 10 kursi. Tiap baris bertambah sama banyak. Menurutmu, berapa banyak kursi pada baris ke-5?',key:'16',hint:'Dari 4 ke 7 bertambah berapa? Coba periksa juga dari 7 ke 10.',guide:'Diketahui 4, 7, 10 dan pertambahan tetap; dicari baris 5. Lanjutan 13, 16.'},
 {title:'Jembatan Selisih',icon:'▥',x:34,y:47,q:'Papan jembatan bertuliskan 12, 17, 22, …, …. Tuliskan dua bilangan berikutnya. Pisahkan dengan koma. Apa yang berubah setiap kali?',key:'27,32',hint:'Bandingkan 17 − 12 dengan 22 − 17.',guide:'Keduanya +5. Dua bilangan selanjutnya 27 dan 32.'},
 {title:'Gua Aturan',icon:'◇',x:55,y:70,q:'Untuk membuka peti, perhatikan pola 48, 42, 36. Berapa bilangan ke-5? Tuliskan aturanmu dan tunjukkan mengapa aturan itu cocok.',key:'24',hint:'Dari 48 ke 42 berkurang berapa? Apakah dari 42 ke 36 juga begitu?',guide:'Kurang 6: 48, 42, 36, 30, 24.'},
 {title:'Bengkel Langkah',icon:'⚙',x:70,y:34,q:'Perhatikan pola 3, 7, 11. Berapa bilangan ke-6? Tulis caramu secara urut. Periksa berapa kali kamu menambah.',key:'23',hint:'Mulai pada posisi 1. Butuh lima perpindahan untuk sampai posisi 6.',guide:'Mulai 3, tambah 4 sebanyak lima kali: 3, 7, 11, 15, 19, 23.'},
 {title:'Mercusuar Kesimpulan',icon:'⚑',x:88,y:69,q:'Pilih satu misi yang sudah kamu selesaikan. Tulis hasilnya. Apa kesimpulanmu? Jelaskan alasanmu.',key:null,hint:'Sebutkan yang dicari, hasilnya, dan aturan yang mendukungnya.',guide:'Kesimpulanmu tersimpan untuk ditinjau guru.'}
];
