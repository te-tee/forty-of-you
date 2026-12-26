import { EMPTY_COMPANY, EMPTY_NAME, letterIn, requestLetter, WONDERS, type LetterWords, type RequestDetails } from "./requestLetter.ts";
import { ABOUTS, PLACES, rightsFor, type AboutId, type NextId, type PlaceId, type RuleId } from "./rights.ts";

/**
 * The page for a letter from a real company, in four languages. A letter goes out in the language that the company
 * reads, so where that is English it stays in English, and the page says so.
 */
export const LANGUAGES = { en: "English", de: "Deutsch", es: "Español", fr: "Français" } as const;
export type Language = keyof typeof LANGUAGES;

/** The language of the visitor's browser, when the page has it. */
export function likelyLanguage(language: string): Language {
  const short = language.slice(0, 2);
  return short in LANGUAGES ? (short as Language) : "en";
}

/** The language of the letter itself. */
export function letterLanguage(page: Language, place: PlaceId): Language {
  if (place === "eu" || place === "other") return page;
  return place === "quebec" && page === "fr" ? "fr" : "en";
}

export interface PageWords {
  title: string;
  lead: string;
  what: string;
  where: string;
  who: string;
  whoHint: string;
  you: string;
  wonder: string;
  copy: string;
  copied: string;
  notCopied: string;
  print: string;
  back: string;
  stays: string;
  inEnglish: string | null;
  places: Record<PlaceId, string>;
  abouts: Record<AboutId, string>;
  /** The buttons, in the order of `WONDERS`. */
  wonders: string[];
  expect: {
    title: string;
    ask: string;
    noRule: string;
    by: string;
    /** After the date. */
    today: string;
    ruled: string;
    notRuled: string;
    silent: string;
    noNext: string;
    advice: string;
  };
  /** What each rule gives. English has them in rights.ts. */
  gives?: Record<RuleId, string>;
  next?: Record<NextId, { text: string; label: string }>;
  /** After the name of a page that is in English. */
  sourceNote: string;
  /** The box for the letter they got. */
  paste: {
    label: string;
    hint: string;
    read: string;
    reading: string;
    /** Above what was found. */
    found: string;
    nothing: string;
    company: string;
    reason: string;
    byRules: string;
    /** `{}` stands for the name of the AI. */
    byAi: string;
    letAi: string;
    failed: string;
    /** For someone who gave an AI key. */
    withKey: string;
  };
}

export const PAGE: Record<Language, PageWords> = {
  en: {
    title: "Got a real letter?",
    lead: "This works today, with any company. If an AI said no to you, this letter asks why, and names the rule that helps you.",
    what: "What was it about?",
    where: "Where do you live?",
    who: "Who wrote to you?",
    whoHint: "The company’s name",
    you: "Your name",
    wonder: "What do you wonder about?",
    copy: "Copy the letter",
    copied: "Copied. You can paste it into a mail.",
    notCopied: "Copying did not work. Select the text instead.",
    print: "Print it",
    back: "Back",
    stays: "What you write here stays in your browser.",
    inEnglish: null,
    places: PLACES,
    abouts: ABOUTS,
    wonders: WONDERS.map((fact) => (fact === "neighbourhood" ? "Where I live" : `My ${fact}`)),
    expect: {
      title: "What you can expect",
      ask: "What you can ask for",
      noRule: "We have not found a rule for this one. The letter asks them which one holds.",
      by: "An answer by",
      today: ", if you send it today.",
      ruled: "The rule sets that time, and they can ask for more.",
      notRuled: "No rule we know sets a time, so the letter does.",
      silent: "If they don’t answer",
      noNext: "Write once more. After that, a free legal advice centre near you can help.",
      advice: "This is not legal advice. We read each rule on the page it links to, in December 2026.",
    },
    paste: {
      label: "Paste the letter you got, and add what you wonder about",
      hint: "Dear applicant, we are sorry to tell you…",
      read: "Read it for me",
      reading: "Reading…",
      found: "What it found in your words",
      nothing: "It found nothing about you in these words. You can choose below.",
      company: "They wrote",
      reason: "Their reason",
      byRules: "Read by plain rules, which only know some English words. Please look over what they chose.",
      byAi: "Read by {}. The page checked that each quote is in your words. Please look over what it chose.",
      letAi: "Let this browser’s own AI read it",
      failed: "The letter could not be read just now. You can fill in everything below yourself.",
      withKey: "What you paste goes to the AI provider whose key you gave.",
    },
    sourceNote: "",
  },
  de: {
    title: "Haben Sie einen echten Brief bekommen?",
    lead: "Das hilft schon heute, bei jedem Unternehmen. Hat eine KI Nein zu Ihnen gesagt, fragt dieser Brief nach dem Warum und nennt die Regel, die Ihnen hilft.",
    what: "Worum ging es?",
    where: "Wo wohnen Sie?",
    who: "Wer hat Ihnen geschrieben?",
    whoHint: "Name des Unternehmens",
    you: "Ihr Name",
    wonder: "Woran könnte es gelegen haben?",
    copy: "Brief kopieren",
    copied: "Kopiert. Sie können ihn in eine Mail einfügen.",
    notCopied: "Das Kopieren hat nicht geklappt. Markieren Sie bitte den Text.",
    print: "Drucken",
    back: "Zurück",
    stays: "Was Sie hier schreiben, bleibt in Ihrem Browser.",
    inEnglish: "Der Brief ist auf Englisch, damit das Unternehmen dort ihn lesen kann.",
    places: {
      eu: "Europäische Union",
      uk: "Vereinigtes Königreich",
      california: "Kalifornien",
      colorado: "Colorado",
      us: "Anderer US-Bundesstaat",
      quebec: "Québec",
      other: "Woanders",
    },
    abouts: { loan: "Kredit", job: "Arbeitsstelle", home: "Mietwohnung", insurance: "Versicherung", other: "Etwas anderes" },
    wonders: ["Mein Name", "Mein Alter", "Mein Geschlecht", "Meine Herkunft", "Meine Familie", "Mein Wohnort", "Meine Arbeit", "Meine Gesundheit", "Meine Religion", "Meine Ausbildung"],
    expect: {
      title: "Was Sie erwarten können",
      ask: "Was Sie verlangen können",
      noRule: "Hierfür haben wir keine Regel gefunden. Der Brief fragt, welche gilt.",
      by: "Eine Antwort bis",
      today: ", wenn Sie ihn heute abschicken.",
      ruled: "Diese Frist setzt die Regel. Das Unternehmen kann um mehr Zeit bitten.",
      notRuled: "Wir kennen keine Regel mit einer Frist, also setzt der Brief eine.",
      silent: "Wenn keine Antwort kommt",
      noNext: "Schreiben Sie noch einmal. Danach kann eine kostenlose Rechtsberatung in Ihrer Nähe helfen.",
      advice: "Das ist keine Rechtsberatung. Wir haben jede Regel im Dezember 2026 auf der verlinkten Seite gelesen.",
    },
    gives: {
      eu: "Eine verständliche Erklärung, wie das System zu seiner Antwort über Sie kam, wenn es ohne einen Menschen entschieden hat.",
      uk: "Auskunft über die Entscheidung, einen Menschen, der noch einmal hinschaut, und einen Weg, sie anzufechten, wenn das System ohne einen Menschen entschieden hat.",
      california: "In einfachen Worten: wofür das System da war, nach welcher Logik es arbeitet und wie es zu Ihrer Antwort führte. Ab dem 1. Januar 2027, für größere Unternehmen, die ein System entscheiden lassen.",
      colorado: "Innerhalb von 30 Tagen nach einem Nein: welchen Anteil das System hatte. Auf Nachfrage: die verwendeten Daten, einen Weg, sie zu berichtigen, und eine Prüfung durch einen Menschen, wo das zumutbar ist. Für Entscheidungen ab dem 1. Januar 2027.",
      quebec: "Die verwendeten Angaben, die Gründe und wichtigsten Faktoren, einen Weg, sie zu berichtigen, und einen Menschen, dem Sie Ihre Sicht schildern können, wenn allein ein System entschieden hat.",
      "us-credit": "Die genauen Hauptgründe für ein Nein zu einem Kredit. Fragen Sie innerhalb von 60 Tagen nach der Entscheidung.",
      "us-job": "Kein landesweites Gesetz verpflichtet Arbeitgeber, die Antwort einer KI zu erklären. Der Brief fragt trotzdem und nennt das Gesetz, das für Einstellungen gilt, auch für Namen.",
      "us-report": "Ob eine Auskunft über Sie eine Rolle spielte und von wem sie kam. Dann können Sie innerhalb von 60 Tagen eine kostenlose Kopie verlangen und Fehler bestreiten.",
    },
    next: {
      eu: { text: "Sie können sich bei der Datenschutzbehörde beschweren, wo Sie wohnen oder arbeiten.", label: "Ihre Behörde finden" },
      uk: { text: "Sie können sich beim ICO beschweren.", label: "So geht es" },
      california: { text: "Sie können sich bei der Datenschutzbehörde von Kalifornien beschweren.", label: "Dort beschweren" },
      colorado: { text: "Zuständig ist die Generalstaatsanwaltschaft von Colorado.", label: "Ihre Seite dazu" },
      quebec: { text: "Sie können sich bei der Datenschutzkommission von Québec beschweren.", label: "Dort beschweren" },
      loan: { text: "Sie können sich bei der US-Behörde für Verbraucherfinanzen beschweren.", label: "Beschwerde beim CFPB" },
      job: { text: "Sie können sich an die EEOC wenden. Sie haben ab der Entscheidung 180 Tage, oder 300, wo ein Gesetz des Staates oder Ortes dasselbe regelt.", label: "So geht es bei der EEOC" },
      home: { text: "Sie können es innerhalb eines Jahres dem US-Wohnungsministerium melden.", label: "Wie das HUD Meldungen behandelt" },
    },
    paste: {
      label: "Fügen Sie den Brief ein, und schreiben Sie dazu, was Sie vermuten",
      hint: "Sehr geehrte Damen und Herren, leider müssen wir Ihnen mitteilen…",
      read: "Für mich lesen",
      reading: "Wird gelesen…",
      found: "Was in Ihren Worten steht",
      nothing: "In diesen Worten steht nichts über Sie. Sie können unten selbst wählen.",
      company: "Absender",
      reason: "Deren Begründung",
      byRules: "Gelesen von einfachen Regeln, die nur einige englische Wörter kennen. Bitte sehen Sie nach, was sie gewählt haben.",
      byAi: "Gelesen von: {}. Die Seite hat geprüft, dass jedes Zitat in Ihren Worten steht. Bitte sehen Sie nach, was gewählt wurde.",
      letAi: "Die KI dieses Browsers lesen lassen",
      failed: "Der Brief konnte gerade nicht gelesen werden. Sie können unten alles selbst ausfüllen.",
      withKey: "Was Sie einfügen, geht an den KI-Anbieter, dessen Schlüssel Sie eingegeben haben.",
    },
    sourceNote: " (Englisch)",
  },
  es: {
    title: "¿Ha recibido una carta de verdad?",
    lead: "Esto ya sirve hoy, con cualquier empresa. Si una IA le dijo que no, esta carta pregunta por qué y cita la norma que le ayuda.",
    what: "¿De qué se trataba?",
    where: "¿Dónde vive?",
    who: "¿Quién le escribió?",
    whoHint: "El nombre de la empresa",
    you: "Su nombre",
    wonder: "¿A qué cree que se debió?",
    copy: "Copiar la carta",
    copied: "Copiada. Puede pegarla en un correo.",
    notCopied: "No se pudo copiar. Seleccione el texto.",
    print: "Imprimir",
    back: "Volver",
    stays: "Lo que escribe aquí se queda en su navegador.",
    inEnglish: "La carta está en inglés, para que la empresa de allí pueda leerla.",
    places: {
      eu: "Unión Europea",
      uk: "Reino Unido",
      california: "California",
      colorado: "Colorado",
      us: "Otro estado de EE. UU.",
      quebec: "Quebec",
      other: "Otro lugar",
    },
    abouts: { loan: "Un préstamo", job: "Un empleo", home: "Un alquiler", insurance: "Un seguro", other: "Otra cosa" },
    wonders: ["Mi nombre", "Mi edad", "Mi sexo", "Mi origen", "Mi familia", "Dónde vivo", "Mi trabajo", "Mi salud", "Mi religión", "Mi formación"],
    expect: {
      title: "Qué puede esperar",
      ask: "Qué puede pedir",
      noRule: "No hemos encontrado una norma para este caso. La carta pregunta cuál se aplica.",
      by: "Una respuesta antes del",
      today: ", si la envía hoy.",
      ruled: "La norma fija ese plazo, y la empresa puede pedir más tiempo.",
      notRuled: "No conocemos una norma que fije un plazo, así que lo fija la carta.",
      silent: "Si no responden",
      noNext: "Escriba otra vez. Después, un servicio gratuito de orientación jurídica cerca de usted puede ayudarle.",
      advice: "Esto no es asesoramiento jurídico. Leímos cada norma en la página enlazada, en diciembre de 2026.",
    },
    gives: {
      eu: "Una explicación clara de cómo llegó el sistema a su respuesta sobre usted, si decidió sin una persona.",
      uk: "Información sobre la decisión, una persona que la revise y una forma de impugnarla, si el sistema decidió sin una persona.",
      california: "En palabras sencillas: para qué servía el sistema, su lógica y cómo llevó a su respuesta. Desde el 1 de enero de 2027, en empresas grandes que dejan decidir a un sistema.",
      colorado: "En los 30 días tras un no: qué parte tuvo el sistema. Si lo pide: los datos que usó, cómo corregirlos y la revisión de una persona cuando sea razonable. Para decisiones desde el 1 de enero de 2027.",
      quebec: "La información usada, las razones y los factores principales, cómo corregirla y una persona a quien dar su opinión, si decidió solo un sistema.",
      "us-credit": "Las razones principales y concretas de la negativa de un crédito. Pídalas en los 60 días tras la decisión.",
      "us-job": "Ninguna ley nacional obliga a explicar la respuesta de una IA en una selección de personal. La carta lo pide de todos modos, y cita la ley que rige la contratación, también en cuanto a los nombres.",
      "us-report": "Si influyó un informe sobre usted, y quién lo dio. Después puede pedir una copia gratuita en 60 días y reclamar lo que esté mal.",
    },
    next: {
      eu: { text: "Puede reclamar ante la autoridad de protección de datos del lugar donde vive o trabaja.", label: "Encuentre su autoridad" },
      uk: { text: "Puede reclamar ante el ICO.", label: "Cómo reclamar" },
      california: { text: "Puede reclamar ante la agencia de privacidad de California.", label: "Reclamar allí" },
      colorado: { text: "La fiscalía general de Colorado se encarga de esta ley.", label: "Su página sobre ella" },
      quebec: { text: "Puede reclamar ante la comisión de privacidad de Quebec.", label: "Reclamar allí" },
      loan: { text: "Puede reclamar ante la oficina federal de protección financiera del consumidor.", label: "Reclamar ante el CFPB" },
      job: { text: "Puede acudir a la EEOC. Tiene 180 días desde la decisión, o 300 donde una ley estatal o local regule lo mismo.", label: "Cómo acudir a la EEOC" },
      home: { text: "Puede denunciarlo ante el departamento federal de vivienda en el plazo de un año.", label: "Cómo tramita el HUD las denuncias" },
    },
    paste: {
      label: "Pegue la carta que recibió y añada lo que sospecha",
      hint: "Estimado cliente: lamentamos comunicarle…",
      read: "Leerla por mí",
      reading: "Leyendo…",
      found: "Lo que hay en sus palabras",
      nothing: "En estas palabras no hay nada sobre usted. Puede elegir abajo.",
      company: "Quién escribe",
      reason: "Su motivo",
      byRules: "Leída por reglas sencillas, que solo conocen algunas palabras inglesas. Revise lo que han elegido.",
      byAi: "Leída por: {}. La página comprobó que cada cita está en sus palabras. Revise lo que ha elegido.",
      letAi: "Que la lea la IA de este navegador",
      failed: "No se pudo leer la carta ahora. Puede rellenar todo abajo.",
      withKey: "Lo que pegue va al proveedor de IA cuya clave ha introducido.",
    },
    sourceNote: " (en inglés)",
  },
  fr: {
    title: "Vous avez reçu une vraie lettre ?",
    lead: "Cela sert dès aujourd’hui, avec n’importe quelle entreprise. Si une IA vous a dit non, cette lettre demande pourquoi et cite la règle qui vous aide.",
    what: "De quoi s’agissait-il ?",
    where: "Où habitez-vous ?",
    who: "Qui vous a écrit ?",
    whoHint: "Le nom de l’entreprise",
    you: "Votre nom",
    wonder: "À quoi pensez-vous ?",
    copy: "Copier la lettre",
    copied: "Copiée. Vous pouvez la coller dans un courriel.",
    notCopied: "La copie n’a pas marché. Sélectionnez le texte.",
    print: "Imprimer",
    back: "Retour",
    stays: "Ce que vous écrivez ici reste dans votre navigateur.",
    inEnglish: "La lettre est en anglais, pour que l’entreprise là-bas puisse la lire.",
    places: {
      eu: "Union européenne",
      uk: "Royaume-Uni",
      california: "Californie",
      colorado: "Colorado",
      us: "Un autre État des États-Unis",
      quebec: "Québec",
      other: "Ailleurs",
    },
    abouts: { loan: "Un prêt", job: "Un emploi", home: "Un logement à louer", insurance: "Une assurance", other: "Autre chose" },
    wonders: ["Mon nom", "Mon âge", "Mon sexe", "Mon origine", "Ma famille", "Où j’habite", "Mon travail", "Ma santé", "Ma religion", "Ma formation"],
    expect: {
      title: "Ce que vous pouvez attendre",
      ask: "Ce que vous pouvez demander",
      noRule: "Nous n’avons pas trouvé de règle pour ce cas. La lettre demande laquelle s’applique.",
      by: "Une réponse avant le",
      today: ", si vous l’envoyez aujourd’hui.",
      ruled: "La règle fixe ce délai, et l’entreprise peut demander plus de temps.",
      notRuled: "Nous ne connaissons pas de règle qui fixe un délai, alors la lettre en fixe un.",
      silent: "Sans réponse",
      noNext: "Écrivez encore une fois. Ensuite, un service gratuit d’aide juridique près de chez vous peut vous aider.",
      advice: "Ceci n’est pas un avis juridique. Nous avons lu chaque règle sur la page indiquée, en décembre 2026.",
    },
    gives: {
      eu: "Une explication claire de la façon dont le système est arrivé à sa réponse sur vous, s’il a décidé sans personne.",
      uk: "Des informations sur la décision, une personne qui la réexamine et un moyen de la contester, si le système a décidé sans personne.",
      california: "En mots simples : à quoi servait le système, sa logique, et comment il a mené à votre réponse. À partir du 1er janvier 2027, pour les grandes entreprises qui laissent un système décider.",
      colorado: "Dans les 30 jours après un non : la part du système. Si vous le demandez : les données utilisées, un moyen de les corriger, et l’examen par une personne quand c’est raisonnable. Pour les décisions à partir du 1er janvier 2027.",
      quebec: "Les renseignements utilisés, les raisons et les principaux facteurs, un moyen de les corriger, et une personne à qui donner votre avis, si seul un système a décidé.",
      "us-credit": "Les raisons principales et précises d’un refus de crédit. Demandez-les dans les 60 jours après la décision.",
      "us-job": "Aucune loi nationale n’oblige un employeur à expliquer la réponse d’une IA. La lettre le demande quand même, et cite la loi qui régit l’embauche, y compris pour les noms.",
      "us-report": "Si un rapport sur vous a joué un rôle, et de qui il vient. Vous pouvez ensuite en demander une copie gratuite dans les 60 jours, et contester ce qui est faux.",
    },
    next: {
      eu: { text: "Vous pouvez porter plainte auprès de l’autorité de protection des données là où vous vivez ou travaillez.", label: "Trouver votre autorité" },
      uk: { text: "Vous pouvez porter plainte auprès de l’ICO.", label: "Comment porter plainte" },
      california: { text: "Vous pouvez porter plainte auprès de l’agence de protection de la vie privée de Californie.", label: "Porter plainte" },
      colorado: { text: "Le procureur général du Colorado veille à cette loi.", label: "Sa page à ce sujet" },
      quebec: { text: "Vous pouvez porter plainte auprès de la Commission d’accès à l’information.", label: "Porter plainte" },
      loan: { text: "Vous pouvez porter plainte auprès du bureau fédéral de protection des consommateurs en matière financière.", label: "Porter plainte auprès du CFPB" },
      job: { text: "Vous pouvez saisir l’EEOC. Vous avez 180 jours après la décision, ou 300 là où une loi de l’État ou locale couvre la même chose.", label: "Comment saisir l’EEOC" },
      home: { text: "Vous pouvez le signaler au ministère fédéral du logement, dans un délai d’un an.", label: "Comment le HUD traite les signalements" },
    },
    paste: {
      label: "Collez la lettre reçue, et ajoutez ce que vous soupçonnez",
      hint: "Madame, Monsieur, nous avons le regret de vous informer…",
      read: "La lire pour moi",
      reading: "Lecture…",
      found: "Ce que disent vos mots",
      nothing: "Ces mots ne disent rien sur vous. Vous pouvez choisir ci-dessous.",
      company: "Qui écrit",
      reason: "Leur raison",
      byRules: "Lue par des règles simples, qui ne connaissent que quelques mots anglais. Vérifiez ce qu’elles ont choisi.",
      byAi: "Lue par : {}. La page a vérifié que chaque citation figure dans vos mots. Vérifiez ce qui a été choisi.",
      letAi: "La faire lire par l’IA de ce navigateur",
      failed: "La lettre n’a pas pu être lue. Vous pouvez tout remplir vous-même ci-dessous.",
      withKey: "Ce que vous collez va au fournisseur d’IA dont vous avez donné la clé.",
    },
    sourceNote: " (en anglais)",
  },
};

/** The letter in the languages it can go out in. English is in requestLetter.ts. */
const LETTER: Record<Exclude<Language, "en">, LetterWords> = {
  de: {
    decisions: {
      loan: "Ihrer Entscheidung über meinen Kreditantrag",
      job: "Ihrer Entscheidung über meine Bewerbung",
      home: "Ihrer Entscheidung über meine Bewerbung um eine Mietwohnung",
      insurance: "Ihrer Entscheidung über meinen Versicherungsantrag",
      other: "Ihrer Entscheidung über meinen Antrag",
    },
    wonders: ["mein Name", "mein Alter", "mein Geschlecht", "meine Herkunft", "meine Familie", "mein Wohnort", "meine Arbeit", "meine Gesundheit", "meine Religion", "meine Ausbildung"],
    or: "oder",
    laws: {
      eu: "Ich bitte um diese Auskunft nach Artikel 15 Absatz 1 Buchstabe h der DSGVO. In der Rechtssache C-203/22 (27. Februar 2025) hat der Gerichtshof der EU gesagt, dass eine verständliche Erklärung darüber informieren kann, wie weit eine Abweichung bei den eigenen personenbezogenen Daten zu einem anderen Ergebnis geführt hätte. Genau das möchte ich wissen.",
    },
    unknownLaw: "Bitte sagen Sie mir auch, welche Regel an meinem Wohnort gilt, falls es eine gibt.",
    write: ({ company, person, decision, facts, law, days, reason }) => `${company ? `An ${company}\n\n` : ""}Sehr geehrte Damen und Herren,

ich schreibe Ihnen wegen ${decision}. Soweit ich weiß, war daran ein automatisches System beteiligt.${reason ? ` Sie nennen diesen Grund: „${reason}“. Bitte sagen Sie mir, auf welchen Angaben über mich er beruht.` : ""}

Bitte teilen Sie mir mit:

1. Welche Angaben über mich das System verwendet hat.
2. Was die Hauptgründe für die Antwort waren.
3. Ob die Antwort anders gewesen wäre, wenn ${facts} anders gewesen wäre und sonst alles gleich.
4. Welche kleinste Änderung an meinem Antrag die Antwort geändert hätte.

Bitte lassen Sie außerdem einen Menschen, der die Antwort ändern kann, noch einmal darauf schauen.

${law}

Bitte antworten Sie innerhalb von ${days} Tagen.

Die dritte und die vierte Frage können Sie beantworten, ohne zu zeigen, wie Ihr System arbeitet. Forty of You erklärt einen Weg: Sie beweisen die Antworten, und das System bleibt geheim.

Mit freundlichen Grüßen
${person || "[Ihr Name]"}`,
  },
  es: {
    decisions: {
      loan: "su decisión sobre mi solicitud de préstamo",
      job: "su decisión sobre mi solicitud de empleo",
      home: "su decisión sobre mi solicitud para alquilar una vivienda",
      insurance: "su decisión sobre mi solicitud de seguro",
      other: "su decisión sobre mi solicitud",
    },
    wonders: ["mi nombre", "mi edad", "mi sexo", "mi origen", "mi familia", "mi barrio", "mi trabajo", "mi salud", "mi religión", "mi formación"],
    or: "o",
    laws: {
      eu: "Lo pido conforme al artículo 15, apartado 1, letra h), del RGPD. En el asunto C-203/22 (27 de febrero de 2025), el Tribunal de Justicia de la UE dijo que una explicación clara puede informar a la persona de en qué medida una variación de sus datos personales habría llevado a un resultado diferente. Eso es lo que quiero saber.",
    },
    unknownLaw: "Díganme también qué norma se aplica donde vivo, si hay alguna.",
    write: ({ company, person, decision, facts, law, days, reason }) => `${company ? `A la atención de ${company}\n\n` : ""}Estimados señores y señoras:

Les escribo por ${decision}. Entiendo que intervino un sistema automatizado.${reason ? ` Ustedes dan este motivo: «${reason}». Díganme, por favor, en qué datos sobre mí se basa.` : ""}

Les ruego que me digan:

1. Qué datos sobre mí usó el sistema.
2. Las razones principales de la respuesta.
3. Si la respuesta habría sido distinta si ${facts} hubiera sido diferente y todo lo demás igual.
4. El cambio más pequeño en mi solicitud que habría cambiado la respuesta.

Les pido también que la revise una persona que pueda cambiar la respuesta.

${law}

Les ruego que respondan en un plazo de ${days} días.

Pueden responder a la tercera y a la cuarta pregunta sin mostrar cómo funciona su sistema. Forty of You explica una forma: ustedes demuestran las respuestas, y el sistema sigue siendo secreto.

Atentamente,
${person || "[su nombre]"}`,
  },
  fr: {
    decisions: {
      loan: "votre décision sur ma demande de prêt",
      job: "votre décision sur ma candidature",
      home: "votre décision sur ma demande de location d’un logement",
      insurance: "votre décision sur ma demande d’assurance",
      other: "votre décision sur ma demande",
    },
    wonders: ["mon nom", "mon âge", "mon sexe", "mon origine", "ma famille", "mon quartier", "mon travail", "ma santé", "ma religion", "ma formation"],
    or: "ou",
    laws: {
      eu: "Je le demande au titre de l’article 15, paragraphe 1, point h), du RGPD. Dans l’affaire C-203/22 (27 février 2025), la Cour de justice de l’UE a dit qu’une explication claire peut informer la personne de la mesure dans laquelle une variation de ses données personnelles aurait conduit à un résultat différent. C’est ce que je voudrais savoir.",
      quebec:
        "Je demande, en vertu de l’article 12.1 de la Loi sur la protection des renseignements personnels dans le secteur privé, les renseignements personnels utilisés pour rendre cette décision, les raisons ainsi que les principaux facteurs et paramètres qui y ont mené, et l’occasion de présenter mes observations à une personne en mesure de la réviser.",
    },
    unknownLaw: "Dites-moi aussi quelle règle s’applique là où j’habite, s’il y en a une.",
    write: ({ company, person, decision, facts, law, days, reason }) => `${company ? `À l’attention de ${company}\n\n` : ""}Madame, Monsieur,

Je vous écris au sujet de ${decision}. Je crois comprendre qu’un système automatisé y a pris part.${reason ? ` Vous donnez cette raison : « ${reason} ». Merci de me dire sur quelles données sur moi elle repose.` : ""}

Merci de me dire :

1. Quelles données sur moi le système a utilisées.
2. Les principales raisons de la réponse.
3. Si la réponse aurait été différente si ${facts} avait été différent et tout le reste identique.
4. Le plus petit changement dans ma demande qui aurait changé la réponse.

Je vous demande aussi qu’une personne qui peut changer la réponse réexamine ma demande.

${law}

Merci de me répondre dans un délai de ${days} jours.

Vous pouvez répondre à la troisième et à la quatrième question sans montrer comment votre système fonctionne. Forty of You explique une façon : vous prouvez les réponses, et le système reste secret.

Cordialement,
${person || "[votre nom]"}`,
  },
};

/** The letter to a real company, in the language that company reads. */
export function realLetter(page: Language, details: RequestDetails): string {
  const language = letterLanguage(page, details.place);
  if (language === "en") return requestLetter(details);
  const { company, person } = details;
  // The other languages leave out what the visitor has not filled in.
  const known = { company: company === EMPTY_COMPANY ? "" : company, person: person === EMPTY_NAME ? "" : person };
  return letterIn(LETTER[language], { ...details, ...known });
}

/** What someone can expect, in the page's language. */
export function expectIn(page: Language, place: PlaceId, about: AboutId) {
  const { rules, answer, next } = rightsFor(place, about);
  const { gives, next: nexts, sourceNote } = PAGE[page];
  return {
    answer,
    rules: rules.map((rule) => ({ gives: gives?.[rule.id] ?? rule.gives, source: { ...rule.source, label: rule.source.label + sourceNote } })),
    next: next && { ...next, ...nexts?.[next.id] },
  };
}
