# GA Service · Battle of Excel

Game arcade run-and-gun dengan enam karakter yang dapat dimainkan dan tiga misi evakuasi. Mesin permainan memakai Rust dan WebAssembly. Paket ini sudah siap dijalankan di browser.

## Unggah ke GitHub Pages

1. Ekstrak ZIP dan buka repositori GitHub tujuan.
2. Pilih **Add file → Upload files**. Unggah isi hasil ekstrak ke branch `main` dan pastikan `index.html` ada langsung di root repositori. Sertakan folder `assets`, `js`, `wasm`, dan `rust` serta file `.nojekyll`.
3. Buka **Settings → Pages** dan pilih **Deploy from a branch**. Atur branch ke `main` dan folder ke `/(root)`, lalu klik **Save**.
4. Buka URL yang ditampilkan GitHub Pages setelah deployment selesai.

[Panduan resmi GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Cara main

Pilih Taufik, Aldi, Firda, David, Sumarni, atau Hana. Mulai dari **Dermaga 07** untuk melanjutkan misi secara berurutan. Kamu juga bisa langsung pilih **Galangan Tengah** atau **Menara Sinyal**.

Selamatkan anggota tim dan aktifkan semua panel. Pada misi terakhir, kalahkan juga WALI-07. Tekan **E** di dekat helikopter untuk menyelesaikan misi. Medkit dan senjata diambil saat disentuh.

| Tombol | Aksi |
| --- | --- |
| `←` / `→` atau `A` / `D` | Bergerak |
| `↑` / `W` | Bidik ke atas, atau diagonal saat bergerak |
| `↓` / `S` | Menunduk, atau bidik ke bawah saat di udara |
| `Spasi` | Lompat |
| `J` / `K` / `L` | Tembak / pukul / lempar bom pulsa |
| `E` | Selamatkan tim, aktifkan panel, dan evakuasi |
| `Q` | Ganti senjata |
| `Esc` / `P` | Jeda atau lanjut |

Pada HP, gunakan tombol yang muncul di bawah arena. **Aksi** setara tombol `E`. Rekor dan pengaturan suara tersimpan di browser.

## Jalankan dari komputer

Jalankan server HTTP dari folder yang memuat `index.html`, lalu buka `http://localhost:8000/`.

```sh
python -m http.server 8000
```

## Build ulang setelah mengubah Rust

```sh
rustup target add wasm32-unknown-unknown
cargo build --manifest-path rust/Cargo.toml --target wasm32-unknown-unknown --release --locked
```

Salin `rust/target/wasm32-unknown-unknown/release/ga_arcade.wasm` ke `wasm/ga_arcade.wasm`. Data arena berada di `assets/missions.json`. Perubahan data arena juga perlu diikuti build Rust karena file ini digunakan mesin dan tampilan.
