# La misma cocina · The Same Kitchen

**[Open it](https://fedehostel7-sudo.github.io/la-misma-cocina/?lang=en)** · **[Abrirla en castellano](https://fedehostel7-sudo.github.io/la-misma-cocina/?lang=es)** · [Leer en castellano](#en-castellano)

Two people who shared a kitchen mark where the table was, where the light came in and where they sat. Each does it alone, from memory. Then the two memories light the same room.

<a href="https://fedehostel7-sudo.github.io/la-misma-cocina/?lang=en"><img src="docs/print-en.jpg" width="420" alt="The Same Kitchen. A plan of a kitchen at night. Golden light comes in from the left and blue light from the right; the two tables stand almost in the same spot. Below: Almost the same table. Light from two sides."></a>

*An example, made with the program. / Un ejemplo, hecho con el programa.*

## Why a kitchen / Por qué una cocina

I'm a sculptor and visual artist, and I also work in interior decoration and landscaping. I'm self-taught: nobody taught me to weld, to landscape or to decorate, and people keep hiring me. Where the table goes and where the light comes in is part of my trade. Here, two people answer that from memory.

*Soy escultor y artista visual, y también trabajo en decoración y paisajismo. Soy autodidacta: nadie me enseñó a soldar, ni paisajismo, ni decoración, y me siguen contratando. Dónde va la mesa y por dónde entra la luz es parte de mi oficio. Acá lo contestan dos personas, de memoria.*

It is for siblings, old flatmates, couples, grandparents and grandchildren, and for memory workshops. Nobody wins, and neither drawing is the right one. It works in a phone or computer browser, in English and Spanish. Free, no account.

## How it works

| 1. The table | 2. The light | 3. Your chair | Both |
|---|---|---|---|
| ![Dragging the table in from the door](docs/1-table.jpg) | ![Light coming in through the left wall](docs/2-light.jpg) | ![Choosing a side of the table](docs/3-chair.jpg) | ![Both memories in one kitchen](docs/4-both.jpg) |

Drag or tap. Leave blank what you don’t remember. Then pass the phone, or send a link and wait for the answer. You can keep the result as an image.

**In a workshop or a class.** In pairs. Agree on the kitchen and the door you look in from, and nothing else. Each person marks alone. Open both, and let the question on the screen start the talk. Don’t correct anyone: this is a conversation, not a memory test. This is the first version and it has not been tried in a workshop yet. If you do, [tell us how it went](https://github.com/fedehostel7-sudo/la-misma-cocina/issues/new).

**In an exhibition.** *La misma cocina / The Same Kitchen*, Federico Rodríguez Páez, 2026. Web piece for two people, in Spanish and English, variable duration. It needs one phone or tablet, or one per person. Contact: contacto@federicorodriguezpaez.com. To cite it, use [CITATION.cff](CITATION.cff).

## The second person cannot peek

An invitation link carries a random number and the language it was written in, and nothing else. The first drawing stays on the first phone. The second person’s answer travels back in a link, and only there do the two drawings meet.

If the first phone no longer has its drawing (Safari may clear it after a week without a visit), it asks for it again before opening the answer. On a shared phone, the first drawing is covered until the second is finished.

There is no server to store anything. The page is a handful of static files, its code has no way to send your marks out, its security policy forbids it too, and what comes after the `#` in a link is never sent to the host. The answer and the finished pair do travel inside their links, so anyone who has one of those can open it.

The page takes the drawings out of its own address as soon as it has read them, and it makes the link to both only when you tap *Send both*. On a shared tablet, *?* › *Erase what is kept on this device* clears the drawings, and the browser’s Back and Forward buttons do not bring them back. It cannot reach downloaded images or links that someone already saved or shared.

## Run it, change it

No build and no dependencies.

```sh
python3 -m http.server 8080   # then open http://localhost:8080
npm test                      # rules, links and words
npm run test:browser          # plays the game with touch, mouse and keyboard (needs Playwright; add -- --webkit for Safari’s engine)
```

| File | What it does |
|---|---|
| [`js/memory.js`](js/memory.js) | What a memory is, how two compare, and the links |
| [`js/kitchen.js`](js/kitchen.js) | Draws the room, on screen and in the print |
| [`js/words.js`](js/words.js) | Every sentence, in both languages |
| [`js/app.js`](js/app.js) | The turns, the finger and the keyboard |
| [`js/store.js`](js/store.js), [`js/print.js`](js/print.js) | What stays on the phone, and the image |

The easiest way to help is a new language: one table in `js/words.js`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## En castellano

Dos personas que compartieron una cocina marcan dónde estaba la mesa, por dónde entraba la luz y dónde se sentaban. Cada una por su lado, de memoria. Después las dos memorias iluminan el mismo cuarto.

Sirve para hermanos, compañeros de casa, parejas, abuelos y nietos, y para talleres de memoria. Nadie gana y ningún dibujo es el correcto. Anda en el navegador del teléfono o de la computadora, gratis y sin cuenta.

**La segunda persona no puede espiar.** El enlace de invitación lleva un número al azar y el idioma en que se escribió, y nada más. El primer dibujo se queda en el primer teléfono. La respuesta vuelve en otro enlace y recién ahí se juntan. No hay servidor que guarde nada.

**Quién puede abrir los enlaces.** La invitación no lleva tu dibujo. La respuesta y la lámina conjunta sí llevan marcas en el enlace. Quien reciba uno de esos enlaces puede abrir lo que contiene.

**En una tableta compartida.** «?» y «Borrar lo guardado en este aparato» limpian los dibujos, y los botones Atrás y Adelante del navegador no los traen de vuelta. Las imágenes descargadas y los enlaces que alguien ya guardó o compartió siguen funcionando.

**En un taller o una clase.** De a dos. Acuerden qué cocina es y desde qué puerta se mira, nada más. Cada uno marca solo. Abran las dos y dejen que la pregunta de la pantalla empiece la charla. No corrijan a nadie: es una conversación, no una prueba de memoria. Es la primera versión y todavía no se probó en un taller.

**En una exposición.** *La misma cocina*, Federico Rodríguez Páez, 2026. Pieza web para dos personas, en castellano e inglés, duración variable. Necesita un teléfono o tableta, o uno por persona. Contacto: contacto@federicorodriguezpaez.com. Para citarla: [CITATION.cff](CITATION.cff).

## Author and licence

By [Federico Rodríguez Páez](https://federicorodriguezpaez.com), sculptor and poet, Punta del Este, Uruguay. The code is under the [MIT licence](LICENSE). The typeface is [Fraunces](https://github.com/undercasetype/Fraunces), under the [SIL Open Font License](fonts/OFL.txt).
