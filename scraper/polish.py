"""Poļu vārdi veikalu nosaukumos (Eltek, Multicore u.c. ņem tekstus no poļu piegādātājiem) -> latviski.
Ko nevar iztulkot, izmet (vārdi ar poļu burtiem ą ć ę ł ń ś ź ż). Tas pats saraksts ir arī site/app.js (PL_WORDS)."""
import re

# (regex, latviski) - secībai ir nozīme: garākās frāzes vispirms
PL_WORDS = [
    (r"Nagrywarka zewn[eę]trzna", "Ārējais DVD rakstītājs"), (r"zewn[eę]trzna karta graficzna", "ārējā video uztveršanas karte"),
    (r"Pad termoprzewodz[aą]cy", "Termopaliktnis"), (r"termoprzewodz[aą]c\w*", "termo"), (r"Nap[eę]d optyczny", "Diskdzinis"),
    (r"dysk optyczny", "optiskais diskdzinis"), (r"\boptyczn\w*", "optiskais diskdzinis"), (r"Dysk SSD", "SSD disks"), (r"\bDysk\w*", "disks"),
    (r"Karta sieciowa", "Tīkla karte"), (r"Karta graficzna", "Videokarte"), (r"P[lł]yta g[lł][oó]wna", "Mātesplate"),
    (r"Zasilacz(?=ATX)", "Barošanas bloks "), (r"\bZasilacz\w*", "Barošanas bloks"), (r"z wentylatorem", "ar ventilatoru"), (r"\bWentylator\w*", "Ventilators"),
    (r"Ch[lł]odzenie\w*", "Dzesēšana"), (r"\bObudow\w*", "Korpuss"), (r"\bPami[eę][cć]\w*", "Atmiņa"),
    (r"\bKlawiatur\w*", "Klaviatūra"), (r"\bmechaniczn\w*", "mehāniskā"), (r"\bmembranow\w*", "membrānas"), (r"\bgamingow\w*", "spēļu"),
    (r"dla graczy", "spēlētājiem"), (r"\bbezprzewodow\w*", "bezvadu"), (r"\bprzewodow\w*", "ar vadu"), (r"\bdwupasmow\w*", "divjoslu"), (r"\btrzypasmow\w*", "trīsjoslu"), (r"\bjednopasmow\w*", "vienjoslas"),
    (r"z pod[sś]wietleniem", "ar apgaismojumu"), (r"\bpod[sś]wietl\w*", "ar apgaismojumu"), (r"\bPodk[lł]adk\w*", "peles paliktnis"),
    (r"\bMysz\w*", "Pele"), (r"\bS[lł]uchawk\w*", "Austiņas"), (r"\bFotel\w*", "Krēsls"), (r"\bG[lł]o[sś]nik\w*", "Skaļruņi"),
    (r"\bKamera internetowa", "Web kamera"), (r"\bCzytnik\w*", "Lasītājs"), (r"\bKabel\b", "Kabelis"), (r"\bPrzew[oó]d\w*", "Vads"),
    (r"\b[LŁ]adowark\w*", "Lādētājs"), (r"\bUchwyt\w*", "Stiprinājums"), (r"\bmonitory\b", "monitoriem"), (r"\bZestaw\w*", "Komplekts"),
    (r"Stacja dokuj[aą]ca|\bdokuj[aą]c\w*", "dokstacija"), (r"\bEtui(?:konsol[eę])?", "Maciņš"), (r"Deluxekonsol[eę]", "Deluxe maciņš"),
    (r"szk[lł]o hartowane|\bhartowan\w*", "aizsargstikls"), (r"folia ochronna", "aizsargplēve"), (r"\bnak[lł]adk\w*", "uzlikas"),
    (r"\bTorba\b", "Soma"), (r"\bPokrowiec\b", "Pārvalks"), (r"\bFutera[lł]\b", "Futrālis"), (r"\bOs[lł]on\w*", "Aizsargs"),
    (r"\bKierownic\w*", "Stūre"), (r"\bPeda[lł]y\b", "Pedāļi"), (r"\bKontroler\b", "Kontrolieris"), (r"z wymienn[aą] bateri[aą]", "ar maināmu akumulatoru"),
    (r"\bBateri\w*", "Akumulators"), (r"\bprzeno[sś]n\w*", "portatīvs"), (r"\bKONSOLA\b", "Konsole"), (r"\bGIER\b", "spēles"), (r"\bGry\b", "Spēles"),
    (r"Wisz[aą]cy Stoj[aą]cy Automat|Automat\s?Stoj[aą]c\w* Na", "spēļu automāts"), (r"\bpada\b", "pultij"), (r"\bdo konsoli\b", "konsolei"),
    (r"\bdo pad[oó]w", "pultīm"), (r"\bkonsolę\b", "konsolei"), (r"\bpod(?=Nintendo|PS|Xbox)", "priekš "), (r"\bz oknem\b", "ar logu"),
    (r"\bdachowy\b", "jumta"), (r"\bszaf\b", "skapjiem"), (r"\bpasywny\b", "pasīvs"), (r"\brejestratora\b", "videoreģistratoram"),
    (r"\bczarno-\w+", "melns"), (r"\bczarn\w*", "melns"), (r"\bbia[lł][aey]\b|\bbia[lł]y\b", "balts"), (r"\bszar[aey]\b|\bszary\b", "pelēks"),
    (r"\bsrebrn\w*-?", "sudraba"), (r"\bczerwon\w*", "sarkans"), (r"\bniebiesk\w*", "zils"), (r"\bzielon\w*", "zaļš"), (r"\br[oó][zż]ow\w*", "rozā"),
    (r"\bsza[lł]wiow\w*", "zaļš"), (r"\bzewn[eę]trzn\w*", "ārējais"), (r"\bwewn[eę]trzn\w*", "iekšējais"), (r"\boraz\b", "un"),
    (r"^i komputerow\w*", "Datora skaļruņi"), (r"^i sufitow\w*", "Griestu skaļruņi"), (r"\bkomputerow\w*", "datora"), (r"\bsufitow\w*", "griestu skaļrunis"), (r"\bkom[oó]rkow\w*", "Mobilais telefons"), (r"\bstacjonarn\w*", "Galda telefons"), (r"\banalogow\w*", "analogā"), (r"\bnatychowy\b|\bnatychmiastow\w*", "Momentfoto kamera"), (r"\bDru(?:k|karka)? laserow\w*|\bDrua laserow\w*", "Lāzerprinteris"), (r"\bDru(?:k|karka)? atramentow\w*|\bDrua atramentow\w*", "Tintes printeris"), (r"\bTelewizor\w*", "Televizors"),
    (r"\bdla\b", "priekš"), (r"\bdo\b(?= [A-Z0-9])", "priekš"), (r"\bNA TV\b", "TV"),
]
_PL = [(re.compile(rx, re.I), lv) for rx, lv in PL_WORDS]
_PL_LEFT = re.compile(r"\S*[ąćęłńśźżĄĆĘŁŃŚŹŻ]\S*")


_SHOP_NOTES = re.compile(r"\*[^*]{2,40}\*|\bIR UZ VIETAS!?|\bAKCIJA!?|\bJAUNUMS!?|\bTOP PRECE!?", re.I)


def de_pl(t: str) -> str:
    """Poļu vārdi -> latviski, neiztulkotie izmesti; arī veikalu piezīmes ("*IR UZ VIETAS!*") ārā."""
    if not t:
        return t
    t = _SHOP_NOTES.sub(" ", t)
    for rx, lv in _PL:
        t = rx.sub(lv, t)
    t = _PL_LEFT.sub("", t)  # neiztulkotie poļu vārdi
    return re.sub(r"\s{2,}", " ", t).strip(" -,")
