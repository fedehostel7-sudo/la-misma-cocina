# La misma cocina · The Same Kitchen

**[Open it](https://fedehostel7-sudo.github.io/la-misma-cocina/?lang=en)** · **[Abrirla en castellano](https://fedehostel7-sudo.github.io/la-misma-cocina/?lang=es)** · [Leer en castellano](#en-castellano)

Two people who shared a kitchen mark where the table was, where the light came in and where they sat. Each does it alone, from memory. Then the two memories light the same room.

<a href="https://fedehostel7-sudo.github.io/la-misma-cocina/?lang=en"><img src="docs/print-en.jpg" width="420" alt="The Same Kitchen. A plan of a kitchen at night. Golden light comes in from the left and blue light from the right; the two tables stand almost in the same spot. Below: Almost the same table. Light from two sides."></a>

*An example, made with the program. / Un ejemplo, hecho con el programa.*

## Why a kitchen / Por qué una cocina

I make sculptures and work with the space things take up. When two people remember the same kitchen, do they put the table in the same place?

*Soy escultor. Trabajo con el lugar que ocupan las cosas. Si dos personas recuerdan la misma cocina, ¿ponen la mesa en el mismo lugar?*

It is for siblings, old flatmates, couples, grandparents and grandchildren, and for memory workshops. Nobody wins, and neither drawing is the right one. It works in a phone or computer browser, in English and Spanish. Free, no account.

## How it works

| 1. The table | 2. The light | 3. Your chair | Both |
|---|---|---|---|
| ![Dragging the table in from the door](docs/1-table.jpg) | ![Light coming in through the left wall](docs/2-light.jpg) | ![Choosing a side of the table](docs/3-chair.jpg) | ![Both memories in one kitchen](docs/4-both.jpg) |

Drag or tap. Leave blank what you don’t remember. Then pass the phone, or send a link and wait for the answer. You can keep the result as an image.

**In a workshop or a class.** Choose a kitchen and agree on the door you’re looking through. Make your marks separately. Open both drawings and let the question on screen start a conversation. Leave each memory as it is. This piece has yet to be tried in a workshop. [Tell us how it went](https://github.com/fedehostel7-sudo/la-misma-cocina/issues/new).

**In an exhibition.** *La misma cocina / The Same Kitchen*, Federico Rodríguez Páez, 2026. Web piece for two people, in Spanish and English, variable duration. It needs one phone or tablet, or one per person. Contact: contacto@federicorodriguezpaez.com. To cite it, use [CITATION.cff](CITATION.cff).

## What travels in the link

The invitation contains a random identifier and a language. Your drawing stays on your device if storage is available. An answer carries the other person’s marks. When you open it, tap **Send both** so the other person can see the pair too. Anyone with an answer or a pair link can open what it contains.

If the browser has lost your drawing or private browsing prevented it from being saved, draw it again to open the answer. When you pass a phone, the first drawing is covered during the second turn.

The page consists of static files. Marks in a link are after the `#`, which the browser leaves out of the request to the host. With storage available, the app removes the marks from the address once it has saved the current turn. Otherwise, the incoming link stays in the address so you can reload it.

**On a shared tablet** choose **? → Erase what is kept on this device** before passing it on. The app removes its saved invitations and the current tab’s game. Other tabs in this browser check for erasure before restoring a game. A suspended tab can retain a local copy until it wakes up. If erasure cannot be verified, retry and close the tabs. Images, browser history and links already saved or sent are beyond the app’s control.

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
| [`index.html`](index.html) | Startup and retry. Keep the script hash in the content policy in sync with the embedded module |
| [`js/app.js`](js/app.js) | The turns, the finger and the keyboard |
| [`js/store.js`](js/store.js), [`js/print.js`](js/print.js) | What stays on the phone, and the image |

The easiest way to help is a new language: one table in `js/words.js`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## En castellano

Dos personas que compartieron una cocina marcan dónde estaba la mesa, por dónde entraba la luz y dónde se sentaban. Cada una por su lado, de memoria. Después las dos memorias iluminan el mismo cuarto.

Sirve para hermanos, compañeros de casa, parejas, abuelos y nietos, y para talleres de memoria. Nadie gana y ningún dibujo es el correcto. Anda en el navegador del teléfono o de la computadora, gratis y sin cuenta.

**Qué viaja en el enlace.** La invitación lleva un número al azar y el idioma. Si el navegador permite guardar, tu dibujo queda en el aparato. Si ya no está cuando llega la respuesta, podés volver a dibujarlo. Al pasar el teléfono, el primer dibujo queda tapado durante el segundo turno.

**Quién puede abrir los enlaces.** La respuesta lleva las marcas de la otra persona. Cuando la abras, tocá **Mandar las dos** para que también pueda ver la pareja. Quien tenga uno de esos enlaces puede abrir lo que contiene. Las marcas van después del `#` y el navegador las omite al pedir la página al servidor. La aplicación las retira de la dirección cuando consigue guardar el turno. Si no puede, conserva el enlace recibido para que funcione la recarga.

**En una tableta compartida** elegí **? → Borrar lo guardado en este aparato** antes de pasarla. Se eliminan las invitaciones guardadas y la partida de esta pestaña. Las demás pestañas del mismo navegador comprueban el borrado antes de restaurar una partida. Una pestaña suspendida puede conservar una copia local hasta que vuelva a activarse. Si aparece un aviso de borrado sin confirmar, volvé a intentarlo y cerrá las pestañas. Las descargas, el historial del navegador y los enlaces ya guardados o enviados quedan fuera de la aplicación.

**En un taller o una clase.** Acuerden qué cocina recuerdan y desde qué puerta miran. Cada uno marca por su lado. Abran los dos dibujos y dejen que la pregunta en pantalla empiece la charla. Dejen cada recuerdo como está. La obra todavía no se probó en un taller.

**En una exposición.** *La misma cocina*, Federico Rodríguez Páez, 2026. Pieza web para dos personas, en castellano e inglés, duración variable. Necesita un teléfono o tableta, o uno por persona. Contacto: contacto@federicorodriguezpaez.com. Para citarla: [CITATION.cff](CITATION.cff).

## Author and licence

By [Federico Rodríguez Páez](https://federicorodriguezpaez.com), sculptor and poet, Punta del Este, Uruguay. The code is under the [MIT licence](LICENSE). The typeface is [Fraunces](https://github.com/undercasetype/Fraunces), under the [SIL Open Font License](fonts/OFL.txt).
