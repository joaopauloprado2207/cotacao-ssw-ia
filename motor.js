function limpar(v) {
    return (v || "").toString().replace(/\D/g, "");
}

function num(v) {
    return parseFloat((v || "").toString().replace(",", ".")) || 0;
}

function set(el, val) {
    if (!el) return;

    el.focus();
    el.value = "";

    el.dispatchEvent(new Event("input", { bubbles: true }));

    setTimeout(() => {
        el.value = val;

        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.dispatchEvent(new Event("blur", { bubbles: true }));
    }, 200);
}

function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

async function preencherCampos(d, doc = document) {

    console.log("🚀 preenchendo SSW...");

    const tipo = (d.tipo_frete || "").toUpperCase();
    let frete = "1"; // CIF padrão
    if (tipo.includes("FOB")) frete = "2";

    const remet = limpar(d.cnpj_remetente);
    const dest = limpar(d.cnpj_destinatario);

    // =======================
    // CNPJ
    // =======================
    if (frete === "1") {
        set(doc.querySelector("#cgc_pag"), remet);
    } else {
        set(doc.querySelector("#cgc_pag"), dest);
    }

    await sleep(800);

    set(doc.querySelector("#cgc_remet"), remet);
    await sleep(800);

    set(doc.querySelector("#cgc_dest"), dest);
    await sleep(800);

    // =======================
    // FRETE (1 ou 2)
    // =======================
    set(doc.querySelector("[name='tp_frete']"), frete);

    // =======================
    // CEP
    // =======================
    set(doc.querySelector("[name='cep_ori']"), limpar(d.cep_origem));
    await sleep(1500);

    set(doc.querySelector("[name='cep_des']"), limpar(d.cep_destino));
    await sleep(1500);

    // =======================
    // NUMÉRICOS
    // =======================
    const peso = num(d.peso);
    const vol = num(d.volumes);
    const nf = num(d.valor_nf);

    set(doc.querySelector("[name='peso']"), peso);
    set(doc.querySelector("[name='qtde_vol']"), vol);
    set(doc.querySelector("[name='vlr_merc']"), nf);

    // =======================
    // CUBAGEM + OBS (IA)
    // =======================
let alt = num(d.altura);
let lar = num(d.largura);
let comp = num(d.comprimento);

// =======================
// EXTRAÇÃO INTELIGENTE
// =======================
if ((!alt || !lar || !comp) && d.texto_original) {

    const texto = d.texto_original.toLowerCase().replace(",", ".");

    const regex = /(\d+\.?\d*)\s*(cm|mm)?\s*x\s*(\d+\.?\d*)\s*(cm|mm)?\s*x\s*(\d+\.?\d*)/g;

    let match;
    let lista = [];

    while ((match = regex.exec(texto)) !== null) {

        let a = parseFloat(match[1]);
        let l = parseFloat(match[3]);
        let c = parseFloat(match[5]);

        // 🔥 converte cm → m
        a = a > 10 ? a / 100 : a;
        l = l > 10 ? l / 100 : l;
        c = c > 10 ? c / 100 : c;

        lista.push({ a, l, c });
    }

    if (lista.length > 0) {

        let somaA = 0, somaL = 0, somaC = 0;

        lista.forEach(m => {
            somaA += m.a;
            somaL += m.l;
            somaC += m.c;
        });

        alt = somaA / lista.length;
        lar = somaL / lista.length;
        comp = somaC / lista.length;

        console.log("📐 múltiplas medidas tratadas");
    }
}

// se veio da IA (cm), converte
if (alt > 10) alt = alt / 100;
if (lar > 10) lar = lar / 100;
if (comp > 10) comp = comp / 100;

// =======================
// CALCULAR CUBAGEM
// =======================
if (alt && lar && comp && vol) {

    const cubagem = alt * lar * comp * vol;

    set(doc.querySelector("[name='cubagem']"), cubagem.toFixed(3));

    const obs = `${vol}v x ${alt.toFixed(2)} x ${lar.toFixed(2)} x ${comp.toFixed(2)}`;

    set(doc.querySelector("[name='observacao']"), obs);

    console.log("📦 cubagem calculada:", cubagem);

} else {
    console.warn("⚠ não foi possível calcular cubagem");
}

console.log("✅ finalizado");
}