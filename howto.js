/* RANGO S — fichas "Cómo se hace": pasos y errores comunes de cada ejercicio.
   [nombres que usa la app], movimiento (guide.js), pasos, evita, extra */
'use strict';

const HOW_LIST = [
  // Calentamiento FIFA 11+ — Parte 1
  [['Carrera recta ida y vuelta'], 'run', ['Marca dos líneas o conos a unos 20–30 m.', 'Trota suave hasta el otro lado y vuelve.', 'Rodilla alineada con el pie en cada apoyo.'], ['Ir rápido: es para calentar.']],
  [['Carrera con cadera hacia afuera'], 'hipOut', ['Trota hasta el primer cono y detente.', 'Levanta la rodilla al frente y ábrela hacia afuera.', 'Apoya y sigue trotando; alterna la pierna en cada cono.'], ['Inclinar el tronco para compensar.']],
  [['Carrera con cadera hacia adentro'], 'hipIn', ['Trota hasta el primer cono y detente.', 'Levanta la rodilla hacia el costado y llévala hacia adentro, al frente.', 'Apoya y sigue trotando; alterna la pierna en cada cono.'], ['Girar todo el cuerpo con la pierna.']],
  [['Círculos alrededor del compañero (o cono)'], 'shuffle', ['Trota hasta el cono o hasta tu compañero.', 'Rodéalo con pasos laterales cortos.', 'Vuelve al trote y repite en el siguiente.'], ['Cruzar los pies.', 'Ir con las rodillas rectas: mantenlas un poco flexionadas.']],
  [['Saltos con contacto de hombros'], 'shoulderJump', ['Trota hacia tu compañero con pasos laterales.', 'En el medio, salta de lado hacia él y choquen hombros.', 'Aterricen con ambos pies, cadera y rodillas flexionadas.'], ['Aterrizar con las rodillas hacia adentro.', 'Sin compañero: haz solo el salto lateral.']],
  [['Carrera rápida adelante y atrás'], 'fwdBack', ['Corre rápido unos 5–10 m.', 'Vuelve unos pasos corriendo hacia atrás.', 'Repite hasta el final del recorrido.'], ['Correr hacia atrás con las piernas rectas.']],
  // Parte 2
  [['Plancha'], 'plank', ['Antebrazos en el suelo, codos bajo los hombros.', 'Sube el cuerpo: de la cabeza a los talones en línea recta.', 'Aprieta abdomen y glúteos y respira normal.'], ['Dejar caer la cadera.', 'Subir demasiado la cadera.']],
  [['Plancha lateral'], 'sidePlank', ['De lado, antebrazo en el suelo con el codo bajo el hombro.', 'Sube la cadera hasta que el cuerpo quede en línea.', 'Aguanta y cambia de lado.'], ['Dejar caer la cadera.', 'Adelantar el hombro de arriba.']],
  [['Isquiotibiales (nórdico)', 'Curl nórdico (isquiotibiales)'], 'nordic', ['De rodillas, tronco recto. Alguien sujeta tus tobillos (o engánchalos bajo un mueble firme).', 'Inclínate hacia adelante lo más lento que puedas, sin doblar la cadera.', 'Cuando ya no aguantes, frena con las manos y empuja para volver.'], ['Doblar la cadera para no bajar.', 'Dejarte caer rápido: lo que trabaja es la bajada lenta.']],
  [['Equilibrio a una pierna'], 'balance', ['Párate en una pierna con la rodilla un poco flexionada.', 'Mantén la cadera nivelada y el tronco alto.', 'Para hacerlo más difícil, pásate un balón con un compañero.'], ['Que la rodilla de apoyo se vaya hacia adentro.']],
  [['Sentadillas'], 'squat', ['Pies al ancho de hombros.', 'Lleva la cadera atrás y abajo, rodillas en la línea de los pies.', 'Sube empujando el suelo. Para progresar, cambia a zancadas caminando.'], ['Rodillas hacia adentro.', 'Levantar los talones.']],
  [['Saltos (verticales y laterales)'], 'jump', ['Pies al ancho de cadera.', 'Baja un poco y salta lo más alto que puedas.', 'Aterriza suave sobre ambos pies con las rodillas flexionadas. Alterna con saltos de lado.'], ['Aterrizar con las rodillas hacia adentro.', 'Aterrizar con las piernas rectas.']],
  // Parte 3
  [['Carrera a través del campo'], 'sprint', ['Corre unos 40 m al 75–80 % de tu velocidad.', 'Vuelve trotando suave.', 'Tronco alto y braceo activo.'], ['Correr al máximo: aún es calentamiento.']],
  [['Carrera con saltos largos'], 'bounds', ['Corre dando zancadas largas y altas.', 'Sube la rodilla de adelante y bracea con el brazo contrario.', 'Aterriza sobre la parte delantera del pie, con la rodilla alineada.'], ['Aterrizar con la rodilla hacia adentro.']],
  [['Cambios de dirección', 'Cambios de dirección suaves'], 'cut', ['Corre 4–5 pasos de frente.', 'Frena apoyando el pie de afuera, con cadera y rodilla flexionadas.', 'Cambia de dirección y acelera.'], ['Frenar con la pierna recta.', 'Que la rodilla se vaya hacia adentro al apoyar.']],

  // Pliometría nivel 1
  [['Pogos (saltos de tobillo)'], 'pogo', ['De pie, rodillas casi rectas.', 'Rebota rápido usando sobre todo los tobillos.', 'Toca el suelo lo menos posible y sin hacer ruido.'], ['Doblar mucho las rodillas.', 'Caer sobre los talones.']],
  [['Saltos adelante-atrás sobre línea'], 'lineFB', ['Pies juntos frente a una línea.', 'Salta adelante y atrás sobre la línea.', 'Contactos cortos y silenciosos.'], ['Pisar la línea.', 'Perder el ritmo.']],
  [['Saltitos laterales sobre línea'], 'lineLat', ['Pies juntos al lado de una línea.', 'Salta de un lado a otro sobre la línea.', 'Ritmo constante, mirada al frente.'], ['Separar los pies.', 'Inclinarte hacia los lados.']],
  [['Salto vertical con aterrizaje estable'], 'jumpStick', ['Baja un poco y salta.', 'Aterriza suave con las rodillas alineadas con los pies.', 'Aguanta quieto 2 s antes del siguiente.'], ['Aterrizar con ruido o con las rodillas hacia adentro.']],
  [['A-skip'], 'askip', ['Avanza con saltitos suaves mientras subes una rodilla.', 'El pie baja justo debajo de la cadera.', 'Alterna con ritmo y bracea con el brazo contrario.'], ['Echar el tronco hacia atrás.']],
  // Nivel 2
  [['Salto desde sentadilla (squat jump)'], 'squatJump', ['Baja a media sentadilla y quédate 2 s.', 'Sal explosivo hacia arriba, sin rebotar.', 'Aterriza suave y vuelve a empezar.'], ['Hacer un rebote antes de saltar.']],
  [['Salto con contramovimiento (CMJ)', 'CMJ repetidos'], 'jump', ['De pie, baja rápido.', 'Salta al máximo de inmediato, ayudándote con los brazos.', 'Aterriza suave. En los repetidos, enlaza los saltos sin pausa.'], ['Aterrizar con las piernas rectas.']],
  [['Salto de longitud'], 'broad', ['Pies al ancho de cadera.', 'Lleva los brazos atrás, baja y salta lo más lejos que puedas.', 'Aterriza y estabiliza antes del siguiente.'], ['Caer hacia adelante al aterrizar.']],
  [['Box jump (bajar caminando)'], 'boxJump', ['Frente a un cajón de 30–60 cm.', 'Salta y aterriza suave arriba, con las rodillas flexionadas.', 'Ponte de pie y baja caminando, no saltando.'], ['Usar un cajón demasiado alto.', 'Bajar saltando.']],
  [['Hops a una pierna en el sitio'], 'singleHop', ['De pie en una pierna.', 'Haz saltitos en el sitio sobre esa pierna.', 'Rodilla alineada con el pie en cada aterrizaje.'], ['Que la rodilla se vaya hacia adentro.']],
  [['Skater bounds'], 'skater', ['De pie en una pierna.', 'Salta de lado y aterriza sobre la otra pierna.', 'Frena y estabiliza 1 s antes de volver.'], ['Caer con la rodilla hacia adentro.']],
  // Nivel 3
  [['Drop jump desde 30 cm'], 'drop', ['Párate en un cajón de 30 cm.', 'Da un paso al frente y déjate caer (no saltes).', 'Al tocar el suelo, rebota hacia arriba lo más rápido posible.'], ['Quedarte mucho tiempo en el suelo.', 'Usar un cajón más alto.']],
  [['Depth jump + sprint 5 m'], 'depthSprint', ['Párate en un cajón bajo.', 'Déjate caer y rebota rápido.', 'Sal a sprint 5 m.'], ['Frenar entre la caída y el sprint.']],
  [['Bounds alternos'], 'bounds', ['Corre dando zancadas largas y potentes.', 'Empuja fuerte con cada pierna y bracea activo.', 'Aterriza sobre la parte delantera del pie.'], ['Dar pasos cortos y rápidos: aquí buscas distancia.']],
  [['Hops a una pierna consecutivos'], 'singleHopFwd', ['De pie en una pierna.', 'Salta hacia adelante varias veces seguidas sobre esa pierna.', 'Rodilla alineada con el pie en cada apoyo.'], ['Seguir si pierdes el control: para y reinicia.']],
  // Potencia sin saltos
  [['Step-up rápido al cajón'], 'stepUpFast', ['Pon un pie completo sobre el cajón.', 'Sube explosivo empujando con esa pierna; la otra sube la rodilla.', 'Baja controlado y repite.'], ['Impulsarte con la pierna de abajo.']],
  [['Swing con mancuerna'], 'swing', ['Pies algo más anchos que la cadera, mancuerna con ambas manos.', 'Lleva la cadera atrás y deja que la mancuerna pase entre las piernas.', 'Empuja la cadera adelante: la mancuerna sube sola hasta el pecho.'], ['Levantar la mancuerna con los brazos.', 'Encorvar la espalda.']],
  [['Pase de pecho con balón contra la pared'], 'chestPass', ['Frente a una pared, balón al pecho.', 'Lanza tan fuerte como puedas, estirando los brazos.', 'Recibe el balón y repite.'], ['Lanzar solo con los brazos: usa todo el cuerpo.']],

  // Prevención extra
  [['Copenhague palanca corta (rodilla apoyada)'], 'copenShort', ['De lado, con la rodilla de arriba apoyada en un banco.', 'Antebrazo de abajo en el suelo, codo bajo el hombro.', 'Sube la cadera hasta quedar en línea y, si puedes, sube la pierna de abajo.'], ['Dejar caer la cadera.']],
  [['Copenhague palanca larga (pie apoyado)'], 'copen', ['De lado, con el pie de arriba apoyado en un banco.', 'Antebrazo de abajo en el suelo, codo bajo el hombro.', 'Sube la cadera hasta quedar en línea y lleva la pierna de abajo hacia el banco.'], ['Dejar caer la cadera.']],
  [['Copenhague dinámico'], 'copenDyn', ['Posición de Copenhague con el pie de arriba en el banco.', 'Baja la cadera hacia el suelo, controlado.', 'Sube hasta quedar en línea y repite.'], ['Hacerlo rápido: baja y sube controlado.']],

  // Fuerza — rodilla
  [['Sentadilla a cajón', 'Sentadilla a cajón alto (rango sin dolor)'], 'boxSquat', ['Párate delante de un cajón o silla, pies al ancho de hombros.', 'Lleva la cadera atrás hasta tocar el cajón, sin dejarte caer.', 'Sube empujando el suelo.'], ['Sentarte y relajarte sobre el cajón.', 'Rodillas hacia adentro.']],
  [['Sentadilla libre'], 'squat', ['Pies al ancho de hombros, puntas un poco hacia afuera.', 'Baja llevando la cadera atrás, pecho alto.', 'Sube empujando el suelo con todo el pie.'], ['Rodillas hacia adentro.', 'Levantar los talones.']],
  [['Sentadilla con pausa 3 s'], 'pauseSquat', ['Baja como en una sentadilla normal.', 'Quédate quieto 3 s abajo, sin relajarte.', 'Sube empujando el suelo.'], ['Rebotar abajo.']],
  [['Sentadilla búlgara', 'Sentadilla búlgara con pausa', 'Sentadilla búlgara con mancuernas'], 'bulgarian', ['Pie de atrás sobre un banco o silla.', 'Baja vertical hasta que la rodilla de atrás casi toque el suelo.', 'Sube empujando con el talón de adelante. Con pausa: aguanta 2 s abajo.'], ['Poner el pie de adelante muy cerca del banco.', 'Dejar caer el tronco hacia adelante.']],
  [['Sentadilla a una pierna a cajón'], 'pistolBox', ['De pie en una pierna delante de un cajón.', 'Baja con control hasta tocar el cajón; la otra pierna va al frente.', 'Sube sin apoyar la otra pierna.'], ['Rodilla hacia adentro.']],
  [['Sentadilla goblet', 'Sentadilla goblet a cajón'], 'goblet', ['Sostén la mancuerna pegada al pecho.', 'Baja con los codos entre las rodillas.', 'Sube empujando el suelo, pecho alto.'], ['Separar la mancuerna del pecho.']],
  [['Sentadilla con barra'], 'barSquat', ['Barra sobre los trapecios, no sobre el cuello.', 'Abdomen firme; baja hasta una profundidad cómoda.', 'Sube empujando el suelo.'], ['Rodillas hacia adentro.', 'Redondear la espalda.']],
  [['Prensa de piernas', 'Prensa de piernas rango parcial'], 'legpress', ['Espalda apoyada, pies al ancho de hombros en la plataforma.', 'Baja controlado hasta donde no se despegue la espalda baja.', 'Empuja sin bloquear las rodillas.'], ['Despegar la cadera del asiento.']],
  // Empuje horizontal
  [['Flexiones inclinadas (manos en mesa)'], 'inclinePush', ['Manos en el borde de una mesa firme, al ancho de hombros.', 'Cuerpo recto de la cabeza a los talones.', 'Baja el pecho al borde y empuja.'], ['Usar una mesa que se mueva.', 'Hundir la cadera.']],
  [['Flexiones', 'Flexiones con pausa abajo', 'Flexiones arquero'], 'pushup', ['Manos un poco más anchas que los hombros.', 'Baja con el cuerpo recto y los codos a unos 45°. Con pausa: aguanta 2 s abajo.', 'Empuja hasta estirar los brazos. En arquero: baja hacia una mano y deja el otro brazo estirado al costado.'], ['Hundir la cadera.', 'Abrir los codos en cruz.']],
  [['Flexiones pies elevados'], 'declinePush', ['Pies sobre un cajón o silla, manos en el suelo.', 'Cuerpo recto.', 'Baja el pecho y empuja.'], ['Hundir la cadera.']],
  [['Press de banca con mancuernas', 'Press con mancuernas agarre neutro'], 'benchDB', ['Acostado en un banco (o en el suelo), pies firmes.', 'Baja las mancuernas hasta sentir el pecho estirado. Agarre neutro: palmas enfrentadas.', 'Empuja hasta estirar los brazos.'], ['Rebotar abajo.', 'Arquear mucho la espalda.']],
  [['Press de banca con barra'], 'bench', ['Escápulas juntas y pies firmes en el suelo.', 'Baja la barra a la mitad del pecho.', 'Empuja hasta estirar los brazos.'], ['Rebotar la barra en el pecho.', 'Levantar la cadera del banco.']],
  // Cadera
  [['Puente de glúteo', 'Puente de glúteo con pausa'], 'bridge', ['Boca arriba, rodillas dobladas, pies apoyados.', 'Empuja con los talones y sube la cadera.', 'Aprieta el glúteo arriba (con pausa: aguanta 2 s) y baja controlado.'], ['Arquear la espalda baja.']],
  [['Puente a una pierna', 'Puente a una pierna con pausa'], 'bridge1', ['Boca arriba, un pie apoyado y la otra pierna estirada.', 'Empuja con el talón y sube la cadera.', 'Mantén la cadera nivelada y baja controlado.'], ['Que la cadera se incline hacia un lado.']],
  [['Peso muerto rumano a una pierna'], 'sldl', ['De pie en una pierna, rodilla suave.', 'Inclínate llevando la cadera atrás; la otra pierna sube atrás en línea con el tronco.', 'Vuelve apretando el glúteo.'], ['Girar la cadera.', 'Redondear la espalda.']],
  [['Peso muerto rumano con mancuernas'], 'rdl', ['Mancuernas pegadas a las piernas, rodillas suaves.', 'Lleva la cadera atrás con la espalda neutra hasta sentir la parte de atrás del muslo.', 'Sube apretando glúteos.'], ['Redondear la espalda.', 'Doblar mucho las rodillas.'], { hold: 'db2' }],
  [['Peso muerto rumano con barra'], 'rdl', ['Barra pegada al cuerpo, rodillas suaves.', 'Lleva la cadera atrás con la espalda neutra.', 'Sube apretando glúteos.'], ['Separar la barra de las piernas.', 'Redondear la espalda.']],
  [['Hip thrust con mancuerna'], 'hipThrust', ['Espalda alta apoyada en un banco, mancuerna sobre la cadera.', 'Empuja con los talones hasta que el cuerpo quede recto.', 'Mentón al pecho, aprieta el glúteo y baja controlado.'], ['Arquear la espalda baja arriba.'], { hold: 'dbHip' }],
  [['Hip thrust con barra'], 'hipThrust', ['Espalda alta apoyada en un banco, barra con almohadilla sobre la cadera.', 'Empuja con los talones hasta que el cuerpo quede recto.', 'Mentón al pecho, aprieta el glúteo y baja controlado.'], ['Arquear la espalda baja arriba.'], { hold: 'barHip' }],
  [['Hip thrust a una pierna en sofá', 'Hip thrust a una pierna con pausa'], 'hipThrust1', ['Espalda alta en el borde del sofá, un pie apoyado.', 'Empuja con ese talón y sube la cadera.', 'Mantén la cadera nivelada y baja controlado. Con pausa: aguanta 2 s arriba.'], ['Arquear la espalda baja.']],
  // Tirón
  [['Remo con toalla en puerta'], 'towelRow', ['Pasa una toalla por la manija de una puerta cerrada y firme.', 'Inclínate atrás con el cuerpo recto y los brazos estirados.', 'Tira llevando los codos atrás y junta las escápulas.'], ['Usar una puerta que se abra hacia ti.', 'Doblar la cadera.']],
  [['Remo con toalla a una mano'], 'towelRow1', ['Igual que el remo con toalla, sujetando con una mano.', 'Inclínate atrás con el cuerpo recto.', 'Tira con el codo atrás sin girar el cuerpo.'], ['Girar el tronco para ayudarte.']],
  [['Remo invertido bajo mesa (rodillas dobladas)'], 'invRowKnee', ['Acuéstate bajo una mesa firme y sujeta el borde.', 'Rodillas dobladas, pies en el suelo, cadera alta.', 'Lleva el pecho hacia la mesa y baja controlado.'], ['Usar una mesa que se mueva o se vuelque.']],
  [['Remo invertido piernas estiradas', 'Remo invertido agarre ancho'], 'invRow', ['Acuéstate bajo una mesa firme y sujeta el borde.', 'Cuerpo recto, apoyado en los talones.', 'Lleva el pecho hacia la mesa y baja controlado.'], ['Hundir la cadera.', 'Usar una mesa que se mueva.']],
  [['Remo invertido pies elevados'], 'invRowFeet', ['Bajo una mesa firme, con los pies sobre una silla.', 'Cuerpo recto.', 'Lleva el pecho hacia la mesa y baja controlado.'], ['Hundir la cadera.']],
  [['Remo con mancuerna a una mano'], 'dbRow', ['Apoya una mano en un banco, espalda recta.', 'Deja colgar la mancuerna con el brazo estirado.', 'Tira hacia la cadera llevando el codo atrás.'], ['Girar el tronco.', 'Tirar hacia el hombro.']],
  [['Remo inclinado con mancuernas'], 'bentRow', ['Inclina el torso a unos 45°, espalda recta, rodillas suaves.', 'Mancuernas colgando bajo los hombros.', 'Lleva los codos atrás y junta las escápulas.'], ['Redondear la espalda.', 'Impulsarte con las piernas.']],
  [['Remo en polea baja'], 'cableRow', ['Sentado, pies apoyados, rodillas suaves.', 'Pecho alto y brazos estirados al frente.', 'Tira el agarre hacia el ombligo, codos atrás.'], ['Balancearte con el tronco.']],
  [['Y-T-W bocabajo'], 'ytw', ['Bocabajo en el suelo, frente apoyada en una toalla.', 'Levanta los brazos del suelo formando una Y, luego una T y luego una W.', 'Junta las escápulas en cada letra y baja lento.'], ['Levantar el pecho del suelo.', 'Subir los hombros hacia las orejas.']],
  [['Dominada negativa (si tienes barra)'], 'pullNeg', ['Sube con un salto o con ayuda hasta tener el mentón sobre la barra.', 'Baja lo más lento que puedas: 3–5 s.', 'Al llegar abajo, apoya los pies y repite.'], ['Dejarte caer.', 'Usar una barra que no esté firme.']],
  [['Jalón al pecho'], 'pulldown', ['Siéntate con las piernas fijas bajo el rodillo.', 'Pecho arriba, agarre un poco más ancho que los hombros.', 'Lleva la barra a la clavícula y sube controlado.'], ['Llevar la barra detrás de la nuca.', 'Balancearte hacia atrás.']],
  // Core
  [['Dead bug'], 'deadbug', ['Boca arriba, brazos hacia el techo y rodillas a 90°.', 'Estira un brazo hacia atrás y la pierna contraria al frente, sin tocar el suelo.', 'Vuelve y cambia de lado.'], ['Despegar la espalda baja del suelo.']],
  [['Plancha con toques de hombro'], 'plankTaps', ['Plancha con los brazos estirados, pies algo separados.', 'Toca el hombro contrario con una mano.', 'Alterna sin mover la cadera.'], ['Balancear la cadera de lado a lado.']],
  [['Plancha con brazos extendidos al frente'], 'plankReach', ['Plancha sobre antebrazos.', 'Adelanta los codos por delante de los hombros.', 'Aguanta con el cuerpo en línea.'], ['Hundir la cadera.']],
  [['Rueda abdominal de rodillas'], 'wheel', ['De rodillas, manos en la rueda bajo los hombros.', 'Rueda hacia adelante solo hasta donde mantengas la espalda neutra.', 'Vuelve contrayendo el abdomen.'], ['Arquear la espalda baja.']],
  [['Bird dog'], 'birddog', ['En cuatro apoyos: manos bajo hombros, rodillas bajo cadera.', 'Estira un brazo al frente y la pierna contraria atrás.', 'Aguanta 2 s, vuelve y cambia de lado.'], ['Girar la cadera.', 'Arquear la espalda.']],
  [['Plancha lateral de rodillas'], 'sidePlankKnee', ['De lado, antebrazo en el suelo y rodillas dobladas.', 'Sube la cadera hasta que rodillas, cadera y hombros queden en línea.', 'Aguanta y cambia de lado.'], ['Dejar caer la cadera.']],
  [['Plancha lateral con elevación de pierna'], 'sidePlankLeg', ['Plancha lateral con el cuerpo en línea.', 'Sube y baja la pierna de arriba.', 'Mantén la cadera alta todo el tiempo.'], ['Dejar caer la cadera al subir la pierna.']],
  [['Paseo del granjero a una mano'], 'farmer', ['Sujeta una mancuerna pesada en una mano.', 'Camina erguido, con los hombros nivelados.', 'Cambia de mano a mitad del tiempo.'], ['Inclinarte hacia el lado del peso.']],
  [['Pallof press'], 'pallof', ['Ponte de costado a la polea o banda, con el agarre al pecho.', 'Empuja al frente y aguanta 2 s sin dejar que te gire.', 'Vuelve al pecho controlado.'], ['Girar el tronco hacia la polea.']],
  // Pierna unilateral
  [['Zancada atrás asistida', 'Zancada atrás'], 'lunge', ['De pie, da un paso largo hacia atrás (en la asistida, apóyate en una silla).', 'Baja la rodilla de atrás hacia el suelo, torso alto.', 'Vuelve empujando con la pierna de adelante.'], ['Rodilla de adelante hacia adentro.']],
  [['Step-up bajo', 'Step-up bajo con mancuernas'], 'stepUp', ['Pon un pie completo sobre un escalón bajo.', 'Sube empujando con esa pierna.', 'Baja controlado.'], ['Impulsarte con la pierna de abajo.']],
  // Empuje vertical
  [['Flexiones pica en mesa'], 'pikeTable', ['Manos en el borde de una mesa firme, cadera alta.', 'Baja la cabeza hacia la mesa doblando los codos.', 'Empuja y vuelve arriba.'], ['Bajar la cadera.']],
  [['Flexiones pica'], 'pike', ['Manos y pies en el suelo, cadera alta en V invertida.', 'Baja la cabeza entre las manos.', 'Empuja y vuelve arriba.'], ['Bajar la cadera hasta convertirla en una flexión normal.']],
  [['Flexiones pica pies elevados'], 'pikeFeet', ['Pies sobre un cajón, cadera alta.', 'Baja la cabeza entre las manos.', 'Empuja y vuelve arriba.'], ['Abrir los codos en cruz.']],
  [['Pino contra la pared (aguante)'], 'handstand', ['Manos en el suelo a un palmo de la pared.', 'Sube las piernas hasta apoyarlas en la pared.', 'Brazos estirados, abdomen firme, y aguanta.'], ['Intentarlo sin dominar antes las flexiones pica.']],
  [['Press militar con mancuernas sentado'], 'pressSeat', ['Sentado con la espalda recta, mancuernas a la altura de los hombros.', 'Empuja hacia arriba hasta estirar los brazos.', 'Baja controlado.'], ['Arquear la espalda.']],
  [['Press militar con mancuernas'], 'press', ['De pie, mancuernas a la altura de los hombros.', 'Abdomen firme y empuja hacia arriba.', 'Baja controlado.'], ['Arquear la espalda.', 'Impulsarte con las piernas.']],
  [['Press landmine', 'Press landmine con mancuerna'], 'landmine', ['Un extremo de la barra en el suelo, en una esquina; sujeta el otro a la altura del hombro. Con mancuerna: empuja en la misma diagonal.', 'Empuja hacia arriba y adelante.', 'Baja controlado.'], ['Arquear la espalda.']],

  // Otras partes de la misión
  [['Caminata o trote suave', 'Caminata, bici o piscina suave'], 'walk', ['Ritmo en el que puedas conversar.', 'Mantén una postura erguida.', 'Si te duele algo, baja el ritmo.'], ['Convertirlo en un entrenamiento duro.']],
  [['Movilidad de cadera y tobillo', 'Movilidad general'], 'mobility', ['Rodilla de atrás en el suelo, pie de adelante apoyado.', 'Lleva la cadera y la rodilla de adelante hacia el frente sin despegar el talón.', 'Vuelve y repite; luego cambia de pierna.'], ['Forzar hasta sentir dolor.']],
  [['Sprints de 10 m al 90 %', 'Sprint 10 m desde parado'], 'sprintStart', ['Posición de salida: un pie adelante, tronco inclinado.', 'Sal explosivo y corre 10 m.', 'Frena suave y vuelve caminando.'], ['Correr cansado: respeta la pausa.']],
];

const HOW = {};
HOW_LIST.forEach(([names, m, p, e, x]) => names.forEach(n => { HOW[n] = { m, p, e, ...(x || {}) }; }));
const howTo = name => HOW[name] || null;
