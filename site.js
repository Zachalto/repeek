"use strict";
const hero = document.getElementById("hero"), pause = hero.querySelector(".pause"), label = on => pause.textContent = on ? "Pause motion" : "Play motion";
hero.prepend(ascii.canvas); pause.onclick = () => label(ascii.play(!ascii.play())); label(ascii.play());
