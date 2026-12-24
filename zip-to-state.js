/* Shared ZIP -> state lookup and state-index loader (used by the near-me page and the
   homepage calculator). Maps a ZIP's first three digits to a state only; it never
   invents a city or funeral-home price. Client-side only: the one request is the
   same-origin /funeral-cost-index-2026-by-state.csv. No cookies, no storage. */
(function () {
  if (window.FuneralZip) return;
  var ZIP3 = {
    "005":"NY","006":"PR","007":"PR","008":"VI","009":"PR",
    "010":"MA","011":"MA","012":"MA","013":"MA","014":"MA","015":"MA","016":"MA","017":"MA","018":"MA","019":"MA",
    "020":"MA","021":"MA","022":"MA","023":"MA","024":"MA","025":"MA","026":"MA","027":"MA","028":"RI","029":"RI",
    "030":"NH","031":"NH","032":"NH","033":"NH","034":"NH","035":"NH","036":"NH","037":"NH","038":"NH","039":"ME",
    "040":"ME","041":"ME","042":"ME","043":"ME","044":"ME","045":"ME","046":"ME","047":"ME","048":"ME","049":"ME",
    "050":"VT","051":"VT","052":"VT","053":"VT","054":"VT","055":"MA","056":"VT","057":"VT","058":"VT","059":"VT",
    "060":"CT","061":"CT","062":"CT","063":"CT","064":"CT","065":"CT","066":"CT","067":"CT","068":"CT","069":"CT",
    "070":"NJ","071":"NJ","072":"NJ","073":"NJ","074":"NJ","075":"NJ","076":"NJ","077":"NJ","078":"NJ","079":"NJ",
    "080":"NJ","081":"NJ","082":"NJ","083":"NJ","084":"NJ","085":"NJ","086":"NJ","087":"NJ","088":"NJ","089":"NJ",
    "100":"NY","101":"NY","102":"NY","103":"NY","104":"NY","105":"NY","106":"NY","107":"NY","108":"NY","109":"NY",
    "110":"NY","111":"NY","112":"NY","113":"NY","114":"NY","115":"NY","116":"NY","117":"NY","118":"NY","119":"NY",
    "120":"NY","121":"NY","122":"NY","123":"NY","124":"NY","125":"NY","126":"NY","127":"NY","128":"NY","129":"NY",
    "130":"NY","131":"NY","132":"NY","133":"NY","134":"NY","135":"NY","136":"NY","137":"NY","138":"NY","139":"NY",
    "140":"NY","141":"NY","142":"NY","143":"NY","144":"NY","145":"NY","146":"NY","147":"NY","148":"NY","149":"NY",
    "150":"PA","151":"PA","152":"PA","153":"PA","154":"PA","155":"PA","156":"PA","157":"PA","158":"PA","159":"PA",
    "160":"PA","161":"PA","162":"PA","163":"PA","164":"PA","165":"PA","166":"PA","167":"PA","168":"PA","169":"PA",
    "170":"PA","171":"PA","172":"PA","173":"PA","174":"PA","175":"PA","176":"PA","177":"PA","178":"PA","179":"PA",
    "180":"PA","181":"PA","182":"PA","183":"PA","184":"PA","185":"PA","186":"PA","187":"PA","188":"PA","189":"PA",
    "190":"PA","191":"PA","192":"PA","193":"PA","194":"PA","195":"PA","196":"PA","197":"DE","198":"DE","199":"DE",
    "200":"DC","202":"DC","203":"DC","204":"DC","205":"DC","201":"VA","206":"MD","207":"MD","208":"MD","209":"MD",
    "210":"MD","211":"MD","212":"MD","214":"MD","215":"MD","216":"MD","217":"MD","218":"MD","219":"MD",
    "220":"VA","221":"VA","222":"VA","223":"VA","224":"VA","225":"VA","226":"VA","227":"VA","228":"VA","229":"VA",
    "230":"VA","231":"VA","232":"VA","233":"VA","234":"VA","235":"VA","236":"VA","237":"VA","238":"VA","239":"VA",
    "240":"VA","241":"VA","242":"VA","243":"VA","244":"VA","245":"VA","246":"VA",
    "247":"WV","248":"WV","249":"WV","250":"WV","251":"WV","252":"WV","253":"WV","254":"WV","255":"WV","256":"WV","257":"WV","258":"WV","259":"WV",
    "260":"WV","261":"WV","262":"WV","263":"WV","264":"WV","265":"WV","266":"WV","267":"WV","268":"WV",
    "270":"NC","271":"NC","272":"NC","273":"NC","274":"NC","275":"NC","276":"NC","277":"NC","278":"NC","279":"NC",
    "280":"NC","281":"NC","282":"NC","283":"NC","284":"NC","285":"NC","286":"NC","287":"NC","288":"NC","289":"NC",
    "290":"SC","291":"SC","292":"SC","293":"SC","294":"SC","295":"SC","296":"SC","297":"SC","298":"SC","299":"SC",
    "300":"GA","301":"GA","302":"GA","303":"GA","304":"GA","305":"GA","306":"GA","307":"GA","308":"GA","309":"GA",
    "310":"GA","311":"GA","312":"GA","313":"GA","314":"GA","315":"GA","316":"GA","317":"GA","318":"GA","319":"GA","398":"GA","399":"GA",
    "320":"FL","321":"FL","322":"FL","323":"FL","324":"FL","325":"FL","326":"FL","327":"FL","328":"FL","329":"FL",
    "330":"FL","331":"FL","332":"FL","333":"FL","334":"FL","335":"FL","336":"FL","337":"FL","338":"FL","339":"FL",
    "341":"FL","342":"FL","344":"FL","346":"FL","347":"FL","349":"FL",
    "350":"AL","351":"AL","352":"AL","354":"AL","355":"AL","356":"AL","357":"AL","358":"AL","359":"AL",
    "360":"AL","361":"AL","362":"AL","363":"AL","364":"AL","365":"AL","366":"AL","367":"AL","368":"AL","369":"AL",
    "370":"TN","371":"TN","372":"TN","373":"TN","374":"TN","375":"TN","376":"TN","377":"TN","378":"TN","379":"TN",
    "380":"TN","381":"TN","382":"TN","383":"TN","384":"TN","385":"TN",
    "386":"MS","387":"MS","388":"MS","389":"MS","390":"MS","391":"MS","392":"MS","393":"MS","394":"MS","395":"MS","396":"MS","397":"MS",
    "400":"KY","401":"KY","402":"KY","403":"KY","404":"KY","405":"KY","406":"KY","407":"KY","408":"KY","409":"KY",
    "410":"KY","411":"KY","412":"KY","413":"KY","414":"KY","415":"KY","416":"KY","417":"KY","418":"KY",
    "420":"KY","421":"KY","422":"KY","423":"KY","424":"KY","425":"KY","426":"KY","427":"KY",
    "430":"OH","431":"OH","432":"OH","433":"OH","434":"OH","435":"OH","436":"OH","437":"OH","438":"OH","439":"OH",
    "440":"OH","441":"OH","442":"OH","443":"OH","444":"OH","445":"OH","446":"OH","447":"OH","448":"OH","449":"OH",
    "450":"OH","451":"OH","452":"OH","453":"OH","454":"OH","455":"OH","456":"OH","457":"OH","458":"OH","459":"OH",
    "460":"IN","461":"IN","462":"IN","463":"IN","464":"IN","465":"IN","466":"IN","467":"IN","468":"IN","469":"IN",
    "470":"IN","471":"IN","472":"IN","473":"IN","474":"IN","475":"IN","476":"IN","477":"IN","478":"IN","479":"IN",
    "480":"MI","481":"MI","482":"MI","483":"MI","484":"MI","485":"MI","486":"MI","487":"MI","488":"MI","489":"MI",
    "490":"MI","491":"MI","492":"MI","493":"MI","494":"MI","495":"MI","496":"MI","497":"MI","498":"MI","499":"MI",
    "500":"IA","501":"IA","502":"IA","503":"IA","504":"IA","505":"IA","506":"IA","507":"IA","508":"IA","509":"IA",
    "510":"IA","511":"IA","512":"IA","513":"IA","514":"IA","515":"IA","516":"IA","520":"IA","521":"IA","522":"IA","523":"IA","524":"IA","525":"IA","526":"IA","527":"IA","528":"IA",
    "530":"WI","531":"WI","532":"WI","534":"WI","535":"WI","537":"WI","538":"WI","539":"WI",
    "540":"WI","541":"WI","542":"WI","543":"WI","544":"WI","545":"WI","546":"WI","547":"WI","548":"WI","549":"WI",
    "550":"MN","551":"MN","553":"MN","554":"MN","555":"MN","556":"MN","557":"MN","558":"MN","559":"MN",
    "560":"MN","561":"MN","562":"MN","563":"MN","564":"MN","565":"MN","566":"MN","567":"MN",
    "570":"SD","571":"SD","572":"SD","573":"SD","574":"SD","575":"SD","576":"SD","577":"SD",
    "580":"ND","581":"ND","582":"ND","583":"ND","584":"ND","585":"ND","586":"ND","587":"ND","588":"ND",
    "590":"MT","591":"MT","592":"MT","593":"MT","594":"MT","595":"MT","596":"MT","597":"MT","598":"MT","599":"MT",
    "600":"IL","601":"IL","602":"IL","603":"IL","604":"IL","605":"IL","606":"IL","607":"IL","608":"IL","609":"IL",
    "610":"IL","611":"IL","612":"IL","613":"IL","614":"IL","615":"IL","616":"IL","617":"IL","618":"IL","619":"IL",
    "620":"IL","622":"IL","623":"IL","624":"IL","625":"IL","626":"IL","627":"IL","628":"IL","629":"IL",
    "630":"MO","631":"MO","633":"MO","634":"MO","635":"MO","636":"MO","637":"MO","638":"MO","639":"MO",
    "640":"MO","641":"MO","644":"MO","645":"MO","646":"MO","647":"MO","648":"MO","649":"MO","650":"MO","651":"MO","652":"MO","653":"MO","654":"MO","655":"MO","656":"MO","657":"MO","658":"MO",
    "660":"KS","661":"KS","662":"KS","664":"KS","665":"KS","666":"KS","667":"KS","668":"KS","669":"KS",
    "670":"KS","671":"KS","672":"KS","673":"KS","674":"KS","675":"KS","676":"KS","677":"KS","678":"KS","679":"KS",
    "680":"NE","681":"NE","683":"NE","684":"NE","685":"NE","686":"NE","687":"NE","688":"NE","689":"NE","690":"NE","691":"NE","692":"NE","693":"NE",
    "700":"LA","701":"LA","703":"LA","704":"LA","705":"LA","706":"LA","707":"LA","708":"LA","710":"LA","711":"LA","712":"LA","713":"LA","714":"LA",
    "716":"AR","717":"AR","718":"AR","719":"AR","720":"AR","721":"AR","722":"AR","723":"AR","724":"AR","725":"AR","726":"AR","727":"AR","728":"AR","729":"AR",
    "730":"OK","731":"OK","733":"TX","734":"OK","735":"OK","736":"OK","737":"OK","738":"OK","739":"OK","740":"OK","741":"OK","743":"OK","744":"OK","745":"OK","746":"OK","747":"OK","748":"OK","749":"OK",
    "750":"TX","751":"TX","752":"TX","753":"TX","754":"TX","755":"TX","756":"TX","757":"TX","758":"TX","759":"TX",
    "760":"TX","761":"TX","762":"TX","763":"TX","764":"TX","765":"TX","766":"TX","767":"TX","768":"TX","769":"TX",
    "770":"TX","771":"TX","772":"TX","773":"TX","774":"TX","775":"TX","776":"TX","777":"TX","778":"TX","779":"TX",
    "780":"TX","781":"TX","782":"TX","783":"TX","784":"TX","785":"TX","786":"TX","787":"TX","788":"TX","789":"TX",
    "790":"TX","791":"TX","792":"TX","793":"TX","794":"TX","795":"TX","796":"TX","797":"TX","798":"TX","799":"TX",
    "800":"CO","801":"CO","802":"CO","803":"CO","804":"CO","805":"CO","806":"CO","807":"CO","808":"CO","809":"CO",
    "810":"CO","811":"CO","812":"CO","813":"CO","814":"CO","815":"CO","816":"CO",
    "820":"WY","821":"WY","822":"WY","823":"WY","824":"WY","825":"WY","826":"WY","827":"WY","828":"WY","829":"WY","830":"WY","831":"WY",
    "832":"ID","833":"ID","834":"ID","835":"ID","836":"ID","837":"ID","838":"ID",
    "840":"UT","841":"UT","842":"UT","843":"UT","844":"UT","845":"UT","846":"UT","847":"UT",
    "850":"AZ","851":"AZ","852":"AZ","853":"AZ","855":"AZ","856":"AZ","857":"AZ","859":"AZ","860":"AZ","863":"AZ","864":"AZ","865":"AZ",
    "870":"NM","871":"NM","872":"NM","873":"NM","874":"NM","875":"NM","877":"NM","878":"NM","879":"NM","880":"NM","881":"NM","882":"NM","883":"NM","884":"NM",
    "885":"TX","889":"NV","890":"NV","891":"NV","893":"NV","894":"NV","895":"NV","897":"NV","898":"NV",
    "900":"CA","901":"CA","902":"CA","903":"CA","904":"CA","905":"CA","906":"CA","907":"CA","908":"CA",
    "910":"CA","911":"CA","912":"CA","913":"CA","914":"CA","915":"CA","916":"CA","917":"CA","918":"CA","919":"CA",
    "920":"CA","921":"CA","922":"CA","923":"CA","924":"CA","925":"CA","926":"CA","927":"CA","928":"CA","930":"CA",
    "931":"CA","932":"CA","933":"CA","934":"CA","935":"CA","936":"CA","937":"CA","938":"CA","939":"CA",
    "940":"CA","941":"CA","942":"CA","943":"CA","944":"CA","945":"CA","946":"CA","947":"CA","948":"CA","949":"CA",
    "950":"CA","951":"CA","952":"CA","953":"CA","954":"CA","955":"CA","956":"CA","957":"CA","958":"CA","959":"CA","960":"CA","961":"CA",
    "967":"HI","968":"HI","969":"GU",
    "970":"OR","971":"OR","972":"OR","973":"OR","974":"OR","975":"OR","976":"OR","977":"OR","978":"OR","979":"OR",
    "980":"WA","981":"WA","982":"WA","983":"WA","984":"WA","985":"WA","986":"WA","988":"WA","989":"WA","990":"WA","991":"WA","992":"WA","993":"WA","994":"WA",
    "995":"AK","996":"AK","997":"AK","998":"AK","999":"AK"
  };

  var ABBR_NAME = {
    AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",
    DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",
    IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",
    MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",
    NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",
    OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",
    TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",
    WI:"Wisconsin",WY:"Wyoming"
  };

  /* Nearest homepage-calculator region for each state (the calculator's six regional
     cost factors). Used only to pre-select the Region dropdown from a ZIP. */
  var STATE_REGION = {
    ME:"northeast",NH:"northeast",VT:"northeast",MA:"northeast",RI:"northeast",CT:"northeast",
    NY:"northeast",NJ:"northeast",PA:"northeast",DE:"northeast",MD:"northeast",DC:"northeast",
    FL:"southeast",GA:"southeast",NC:"southeast",SC:"southeast",VA:"southeast",WV:"southeast",
    KY:"southeast",TN:"southeast",AL:"southeast",
    OH:"midwest",IL:"midwest",MI:"midwest",IN:"midwest",WI:"midwest",MN:"midwest",IA:"midwest",
    MO:"midwest",ND:"midwest",SD:"midwest",NE:"midwest",KS:"midwest",
    TX:"south",LA:"south",OK:"south",AR:"south",MS:"south",
    CA:"west",WA:"west",OR:"west",CO:"west",AK:"west",HI:"west",
    AZ:"mountain",NV:"mountain",UT:"mountain",NM:"mountain",ID:"mountain",MT:"mountain",WY:"mountain"
  };

  function zipToAbbr(zip) {
    var z = String(zip || "").replace(/\D/g, "");
    if (z.length < 5) return null;
    return ZIP3[z.slice(0, 3)] || null;
  }

  function parseCsv(text) {
    var lines = text.trim().split(/\r?\n/);
    var headers = lines[0].split(",");
    return lines.slice(1).map(function (line) {
      var cells = [];
      var cur = "", inQ = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (ch === '"') { inQ = !inQ; continue; }
        if (ch === "," && !inQ) { cells.push(cur); cur = ""; continue; }
        cur += ch;
      }
      cells.push(cur);
      var row = {};
      headers.forEach(function (h, idx) { row[h] = cells[idx]; });
      return row;
    });
  }
  function lookupZipState(zip) {
    var digits = String(zip || "").replace(/\D/g, "").slice(0, 5);
    var abbr = zipToAbbr(digits);
    if (!abbr) return { ok: false, reason: "unmapped", zip: digits };
    var name = ABBR_NAME[abbr];
    if (!name) return { ok: false, reason: "unmapped", zip: digits, abbr: abbr };
    return { ok: true, zip: digits, abbr: abbr, name: name, region: STATE_REGION[abbr] || null };
  }

  var indexPromise = null;
  function loadStateIndex(cb, errCb) {
    if (!indexPromise) {
      indexPromise = fetch("/funeral-cost-index-2026-by-state.csv")
        .then(function (r) { if (!r.ok) throw new Error("csv " + r.status); return r.text(); })
        .then(function (t) {
          var rows = parseCsv(t);
          var byName = {};
          rows.forEach(function (r) { byName[r.State] = r; });
          return { rows: rows, byName: byName };
        });
      indexPromise.catch(function () { indexPromise = null; });
    }
    indexPromise.then(cb, function (err) { if (errCb) errCb(err); });
  }


  var gplPromise = null;
  function loadLocalGpl(cb, errCb) {
    if (!gplPromise) {
      gplPromise = fetch("/data/local-gpl-2026.json")
        .then(function (r) { if (!r.ok) throw new Error("gpl " + r.status); return r.json(); });
      gplPromise.catch(function () { gplPromise = null; });
    }
    gplPromise.then(cb, function (err) { if (errCb) errCb(err); });
  }

  /* Metro ZIP3 clusters so nearby suburbs match their metro's posted GPLs cleanly
     without falsely claiming a distant city in the same state is local. */
  var METRO_CLUSTERS = [
    ["100","101","102","103","104","110","111","112","113","114"], // NYC
    ["900","902","903","904","905","906","907","908","910","911","912","913","914","915","916"], // Los Angeles
    ["919","920","921"], // San Diego
    ["940","941","943","944","945","946","947","948","949"], // SF Bay
    ["606","607","608","600","601","602","603","604","605"], // Chicago
    ["770","772","773","774","775"], // Houston
    ["750","751","752","753","760","761"], // Dallas-Fort Worth
    ["786","787"], // Austin
    ["850","851","852","853"], // Phoenix
    ["021","022","024"], // Boston
    ["190","191","193","194"], // Philadelphia
    ["150","151","152"], // Pittsburgh
    ["330","331","332","333","334"], // Miami / South Florida
    ["327","328","329"], // Orlando
    ["335","336","337"], // Tampa Bay
    ["320","322"], // Jacksonville
    ["300","301","302","303","305"], // Atlanta
    ["430","431","432"], // Columbus OH
    ["440","441","442","443"], // Cleveland / Akron OH
    ["450","451","452"], // Cincinnati OH
    ["800","801","802","803","804"], // Denver
    ["889","890","891"] // Las Vegas
  ];
  var ZIP3_CLUSTER = {};
  METRO_CLUSTERS.forEach(function (arr, idx) {
    arr.forEach(function (p) { ZIP3_CLUSTER[p] = idx; });
  });

  function matchLocalGpl(zip, stateAbbr, gplData) {
    var st = String(stateAbbr || "").toUpperCase();
    var homes = (gplData && gplData.by_state && gplData.by_state[st]) ? gplData.by_state[st] : [];
    if (!homes.length) {
      return { tier: "none", homes: [], localCount: 0, stateCount: 0, stateAbbr: st };
    }
    var digits = String(zip || "").replace(/\D/g, "").slice(0, 5);
    if (digits.length < 5) {
      return {
        tier: "state_examples",
        homes: homes.slice(0, 6).map(function (h) {
          return { home: h, basis: "Posted GPL in " + h.city + ", " + h.state, score: 500 };
        }),
        localCount: 0,
        stateCount: homes.length,
        stateAbbr: st
      };
    }
    var z3 = digits.slice(0, 3);
    var z3Num = parseInt(z3, 10);
    var z5Num = parseInt(digits, 10);
    var targetCluster = Object.prototype.hasOwnProperty.call(ZIP3_CLUSTER, z3) ? ZIP3_CLUSTER[z3] : -1;
    var localMatches = [];
    var stateMatches = [];

    homes.forEach(function (h) {
      var hz = String(h.zip || "");
      var hz3 = String(h.zip3 || (hz ? hz.slice(0, 3) : ""));
      var hz3Num = hz3 ? parseInt(hz3, 10) : NaN;
      var hCluster = (hz3 && Object.prototype.hasOwnProperty.call(ZIP3_CLUSTER, hz3)) ? ZIP3_CLUSTER[hz3] : -2;

      if (hz && hz === digits) {
        localMatches.push({ home: h, basis: "Exact ZIP match (" + h.city + ", " + h.state + ")", score: 0 });
      } else if (hz3 && hz3 === z3) {
        var d5 = hz ? Math.abs(parseInt(hz, 10) - z5Num) : 50;
        localMatches.push({ home: h, basis: "Same ZIP prefix " + z3 + "xx (" + h.city + ", " + h.state + ")", score: 10 + d5 / 100 });
      } else if (targetCluster >= 0 && hCluster === targetCluster) {
        var dc = Number.isFinite(hz3Num) ? Math.abs(hz3Num - z3Num) : 3;
        localMatches.push({ home: h, basis: "Same metro area (" + h.city + ", " + h.state + ")", score: 50 + dc });
      } else if (Number.isFinite(hz3Num) && Math.abs(hz3Num - z3Num) <= 2) {
        localMatches.push({ home: h, basis: "Nearby ZIP area (" + h.city + ", " + h.state + ")", score: 80 + Math.abs(hz3Num - z3Num) });
      } else {
        stateMatches.push({ home: h, basis: "Same state (" + h.city + ", " + h.state + ")", score: 500 + (Number.isFinite(hz3Num) ? Math.abs(hz3Num - z3Num) : 99) });
      }
    });

    function sortFn(a, b) {
      if (a.score !== b.score) return a.score - b.score;
      var pa = a.home.direct_cremation_low || 999999;
      var pb = b.home.direct_cremation_low || 999999;
      if (pa !== pb) return pa - pb;
      return a.home.home_name.localeCompare(b.home.home_name);
    }

    if (localMatches.length > 0) {
      localMatches.sort(sortFn);
      return {
        tier: "local",
        homes: localMatches.slice(0, 8),
        localCount: localMatches.length,
        stateCount: homes.length,
        stateAbbr: st
      };
    }
    stateMatches.sort(sortFn);
    return {
      tier: "state_examples",
      homes: stateMatches.slice(0, 6),
      localCount: 0,
      stateCount: homes.length,
      stateAbbr: st
    };
  }

  function escHtml(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function fmtMoney(n) {
    if (n == null || n === "" || isNaN(Number(n))) return "\u2014";
    return "$" + Math.round(Number(n)).toLocaleString("en-US");
  }

  function renderLocalGplHtml(match, stateName, zip, opts) {
    opts = opts || {};
    var maxItems = opts.maxItems || 6;
    var items = (match && match.homes) ? match.homes.slice(0, maxItems) : [];
    if (!items.length) return "";
    var isLocal = match.tier === "local";
    var badgeText = isLocal
      ? "\u2713 " + match.localCount + " Real Local GPL" + (match.localCount === 1 ? "" : "s") + " Matched" + (zip ? " near ZIP " + escHtml(zip) : "")
      : match.stateCount + " Verified Posted GPL" + (match.stateCount === 1 ? "" : "s") + " in " + escHtml(stateName || match.stateAbbr);
    var heading = isLocal
      ? "Real Posted Local Funeral Home Prices (" + escHtml(items[0].home.city) + ", " + escHtml(match.stateAbbr) + ")"
      : "Verified Posted Funeral Home Prices Elsewhere in " + escHtml(stateName || match.stateAbbr);
    var intro = isLocal
      ? "Actual General Price Lists published by local funeral homes, verified directly from each provider\u2019s posted price list."
      : "We don\u2019t yet have a posted General Price List in your exact ZIP prefix, so we\u2019re showing statewide estimates above plus verified posted GPLs from " + escHtml(stateName || match.stateAbbr) + " funeral homes below for real-world comparison.";

    var cards = items.map(function (m) {
      var h = m.home;
      var dcText = h.direct_cremation || (h.direct_cremation_low ? fmtMoney(h.direct_cremation_low) : "See GPL");
      var basicText = h.basic_services ? fmtMoney(h.basic_services) : "See GPL";
      var tradOrIbLabel = h.traditional_funeral ? "Traditional Full-Service" : "Immediate Burial";
      var tradOrIbText = h.traditional_funeral || h.immediate_burial || "See GPL";
      var dateBits = [];
      if (h.verified_date) dateBits.push("Verified " + escHtml(h.verified_date));
      if (h.gpl_effective) dateBits.push("GPL eff. " + escHtml(h.gpl_effective));
      return '<div class="fca-gpl-card">' +
        '<div class="fca-gpl-card-head">' +
          '<div class="fca-gpl-home-wrap">' +
            '<strong class="fca-gpl-home-name">' + escHtml(h.home_name) + '</strong>' +
            '<span class="fca-gpl-home-loc">' + escHtml(h.city) + ', ' + escHtml(h.state) + (h.zip ? ' ' + escHtml(h.zip) : '') + '</span>' +
          '</div>' +
          '<span class="fca-gpl-basis">' + escHtml(m.basis) + '</span>' +
        '</div>' +
        '<div class="fca-gpl-prices">' +
          '<div class="fca-gpl-price-cell"><span class="fca-gpl-price-lbl">Direct Cremation</span><span class="fca-gpl-price-val">' + escHtml(dcText) + '</span></div>' +
          '<div class="fca-gpl-price-cell"><span class="fca-gpl-price-lbl">Basic Services Fee</span><span class="fca-gpl-price-val">' + escHtml(basicText) + '</span></div>' +
          '<div class="fca-gpl-price-cell"><span class="fca-gpl-price-lbl">' + tradOrIbLabel + '</span><span class="fca-gpl-price-val">' + escHtml(tradOrIbText) + '</span></div>' +
        '</div>' +
        '<div class="fca-gpl-card-foot">' +
          '<span class="fca-gpl-meta">' + (dateBits.length ? dateBits.join(" \u00b7 ") : "Posted General Price List") + '</span>' +
          '<a class="fca-gpl-source-link" href="' + escHtml(h.source_url) + '" target="_blank" rel="noopener noreferrer">View Posted GPL &rarr;</a>' +
        '</div>' +
      '</div>';
    }).join("");

    return '<div class="fca-gpl-results ' + (isLocal ? 'fca-gpl-results--local' : 'fca-gpl-results--state') + '">' +
      '<div class="fca-gpl-results-top">' +
        '<span class="fca-gpl-badge ' + (isLocal ? 'fca-gpl-badge--verified' : 'fca-gpl-badge--state') + '">' + badgeText + '</span>' +
        '<h4 class="fca-gpl-heading">' + heading + '</h4>' +
        '<p class="fca-gpl-sub">' + intro + '</p>' +
      '</div>' +
      '<div class="fca-gpl-grid">' + cards + '</div>' +
    '</div>';
  }

  window.FuneralZip = {
    ABBR_NAME: ABBR_NAME, STATE_REGION: STATE_REGION, zipToAbbr: zipToAbbr,
    parseCsv: parseCsv, lookupZipState: lookupZipState, loadStateIndex: loadStateIndex,
    loadLocalGpl: loadLocalGpl, matchLocalGpl: matchLocalGpl, renderLocalGplHtml: renderLocalGplHtml
  };
})();
