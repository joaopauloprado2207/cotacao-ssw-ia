console.log("🚀 EXTENSÃO SSW IA");

// 🔑 COLOQUE SUA CHAVE AQUI
const OPENAI_KEY = "COLOCAR AQUI";

function detectarAmbiente() {

    const url = window.location.href.toLowerCase();

    if (url.includes("ssw")) return "SSW";

    if (document.querySelector("[name='tp_frete']")) return "FAKE";

    return "UNKNOWN";
}

const AMBIENTE = detectarAmbiente();

console.log("🌍 ambiente:", AMBIENTE);

const CAMPOS_SSW = {
    cep_origem: () => document.querySelector("[name='cep_ori']"),
    cep_destino: () => document.querySelector("[name='cep_des']"),

    remetente: () => document.getElementById("cgc_remet"),
    destinatario: () => document.getElementById("cgc_dest"),

    peso: () => document.querySelector("[name='peso']"),
    volumes: () => document.querySelector("[name='qtde_vol']"),
    valor_nf: () => document.querySelector("[name='vlr_merc']"),
    cubagem: () => document.querySelector("[name='cubagem']"),

    observacao: () => document.querySelector("[name='observacao']"),


    frete: () => document.querySelector("[name='tp_frete']"),
    pagador: () => document.getElementById("cgc_pag")
};

    
	// =========================
	// VARIÁVEL GLOBAL NF
	// =========================
	let dadosNF = null;


	// =========================
	// INIT
	// =========================
	setTimeout(iniciar, 2000);

	function iniciar() {

	const ambiente = detectarAmbiente();
    	
    	if (ambiente === "UNKNOWN") {

        console.log("⛔ bloqueado fora do SSW/mock");
        return;
    }
    	try {

        if (window.top !== window.self) {
            console.log("⛔ ignorado (iframe)");
            return;
        }

        if (window.__PAINEL_SSW_ATIVO__) {
            console.log("⛔ já existe painel");
            return;
        }

        window.__PAINEL_SSW_ATIVO__ = true;

        console.log("✅ iniciando painel");

        criarPainel();

    } catch (e) {
        console.error("💥 ERRO iniciar:", e);
    }
}


// =========================
// PAINEL
// =========================
function criarPainel() {

    try {

        const box = document.createElement("div");
        box.id = "painel-cotacao";

        box.style = `
            position: fixed;
            top: 120px;
            right: 20px;
            width: 320px;
            background: #fff;
            padding: 12px;
            z-index: 999999;
            border-radius: 10px;
            box-shadow: 0 5px 20px rgba(0,0,0,0.2);
            font-family: Arial;
        `;

        box.innerHTML = `
            <b>🚀 Cotação IA</b><br><br>

            <input type="file" id="pdfInput" accept="application/pdf"><br><br>

           <textarea id="entrada" placeholder="Cole os dados da cotação ou anexe a NF (PDF) e informe as medidas." style="width:100%;height:100px;"></textarea> 

            <button id="btn-ia">Preencher</button>
            <button id="btn-copiar">Copiar</button><br><br>

            <button id="btn-limpar">Limpar</button>
        `;

        document.body.appendChild(box);

        document.getElementById("btn-ia").onclick = executarIA;
        document.getElementById("btn-copiar").onclick = copiarCotacao;

        document.getElementById("btn-limpar").onclick = () => {
            document.getElementById("entrada").value = "";
        };

        document.getElementById("pdfInput").addEventListener("change", lerArquivoPDF);

	// 🔥 NOVO
	ativarEventosEntrada();

        console.log("✅ painel criado");

    } catch (e) {
        console.error("💥 ERRO painel:", e);
    }
}

// =========================
// LER PDF
// =========================
async function lerArquivoPDF(e) {

    const file = e.target.files[0];
    if (!file) return;

    const texto = await file.text(); // versão simples (funciona em muitos PDFs)

    console.log("📄 PDF carregado");

    dadosNF = await processarTextoIA(texto);

    alert("📄 NF carregada! Agora informe as medidas.");
}


// =========================
// IA (GENÉRICA)
// =========================
function normalizarTexto(texto) {

    // transforma 30x30x30 em campos separados
    const match = texto.match(/(\d+)\s*x\s*(\d+)\s*x\s*(\d+)/i);

    if (match) {
        texto += `\naltura ${match[1]}\nlargura ${match[2]}\ncomprimento ${match[3]}`;
    }

    return texto;
}
async function processarTextoIA(texto) {

    const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
            "Authorization": "Bearer " + OPENAI_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            model: "gpt-4.1-mini",
            input: `
Extraia dados logísticos e retorne JSON:

{
  "cnpj_remetente": "",
  "cnpj_destinatario": "",
  "cep_origem": "",
  "cep_destino": "",
  "valor_nf": "",
  "peso": "",
  "volumes": "",
  "altura": "",
  "largura": "",
  "comprimento": "",
  "tipo_frete": ""
}

Texto:
${texto}
`
        })
    });

    const data = await response.json();

    let txt = data.output_text || "";

// limpa markdown
txt = txt.replace(/```json|```/g, "").trim();

// tenta extrair só o JSON puro
const match = txt.match(/\{[\s\S]*\}/);

if (match) {
    txt = match[0];
}

try {
    return JSON.parse(txt);
} catch (e) {
    console.error("💥 erro parse IA:", txt);
// 🔥 AGORA TEM FALLBACK
    return extrairDadosManual(texto);
}
}

// =========================
// EXECUTAR IA (PRINCIPAL)
// =========================
async function executarIA() {

    try {

        const textoManual = document.getElementById("entrada").value;

        if (!textoManual && !dadosNF) {
            alert("Informe medidas ou carregue a NF");
            return;
        }

        let dados = {};

        // 🔥 base = NF
        if (dadosNF) {
            dados = { ...dadosNF };
        }

        // 🔥 complemento = texto
        if (textoManual) {

            const dadosMedidas = extrairDadosManual(textoManual);

            dados = {
                ...(dadosNF || {}),
                ...dadosMedidas,
                texto_original: textoManual,

                tipo_frete: (
                    dadosMedidas.tipo_frete ||
                    dadosNF?.tipo_frete ||
                    ""
                )
            };

            console.log("🚨 tipo_frete FINAL:", dados.tipo_frete);

            // 🔥 reforço extra (opcional, mas seguro)
            if (dadosMedidas.tipo_frete) {
                dados.tipo_frete = dadosMedidas.tipo_frete;
            }

        } // ✅ FECHAMENTO CORRETO

        console.log("✅ dados finais:", dados);

        // 🔥 normaliza números
        dados = normalizarNumeros(dados);

        // 🔥 preenche tela
        await preencherCampos(dados);

    } catch (e) {
        console.error("💥 ERRO IA:", e);
        alert("Erro IA");
    }
}


// =========================
// COPIAR COTAÇÃO
// =========================
function copiarCotacao() {

    try {

        const origem = document.querySelector("[name='cep_ori']")?.value || "";
        const destino = document.querySelector("[name='cep_des']")?.value || "";
        const valor = document.querySelector("[name='vlr_merc']")?.value || "";

        const numero = Math.floor(Math.random() * 100000);

        const texto = `📦 Cotação ${numero}

📍 Origem: ${origem}
📍 Destino: ${destino}

💰 Frete: R$ ${valor}
🚚 Prazo: 2 dias úteis`;

        navigator.clipboard.writeText(texto);

        alert("Cotação copiada!");

    } catch (e) {
        console.error(e);
        alert("Erro ao copiar");
    }
}

// =========================
// EVENTOS DO TEXTAREA (CTRL+V + DIGITAÇÃO)
// =========================
function ativarEventosEntrada() {

    const textarea = document.getElementById("entrada");

    if (!textarea) {
        console.warn("⚠️ textarea não encontrado");
        return;
    }

    let timeout = null;

    function processar() {

        const texto = textarea.value;

        if (!texto || texto.trim().length < 10) return;

        console.log("🚀 auto processando...");

        executarIA(); // 🔥 usa seu fluxo já validado
    }

    // DIGITAÇÃO
    textarea.addEventListener("input", () => {

        clearTimeout(timeout);

        timeout = setTimeout(() => {
            console.log("📥 texto detectado");
            processar();
        }, 800);
    });

    // COLAR
    textarea.addEventListener("paste", () => {

        setTimeout(() => {
            console.log("📋 texto colado detectado");
            processar();
        }, 300);
    });
}

// =========================
// FUNÇÕES AUXILIARES GLOBAIS
// =========================

function limparNumero(v) {
    return (v || "").toString().replace(/\D/g, "");
}

function get(regex, texto = document.getElementById("entrada")?.value || "") {
    const match = texto.match(regex);
    return match ? match[1] : "";
}
function normalizarNumeros(dados) {

    function toNumero(v) {
    if (!v) return 0;
    return parseFloat(v.toString().replace(",", ".").replace(/[^\d.]/g, "")) || 0;
}

    dados.peso = toNumero(dados.peso);
    dados.volumes = toNumero(dados.volumes) || 1;

    dados.altura = toNumero(dados.altura);
    dados.largura = toNumero(dados.largura);
    dados.comprimento = toNumero(dados.comprimento);

    dados.valor_nf = toNumero(dados.valor_nf);

    return dados;
}

async function digitarCampo(el, valor) {
    if (!el) return;

    el.focus();
    el.value = "";

    for (let i = 0; i < valor.length; i++) {
        el.value += valor[i];

        el.dispatchEvent(new Event("input", { bubbles: true }));

        await new Promise(r => setTimeout(r, 30));
    }

    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
}

// =========================
// PREENCHER CAMPOS SSW
// =========================
async function preencherCampos(dados) {

    try {

        console.log("🚀 preenchendo SSW...");
// =========================
// FRETE (CIF / FOB)
// =========================
// =========================
// FRETE (CIF / FOB)
// =========================
const freteEl = CAMPOS_SSW.frete();

if (freteEl && dados.tipo_frete) {

    const tipo = dados.tipo_frete.toUpperCase();

    const valorFrete =
        tipo === "CIF" ? "1" :
        tipo === "FOB" ? "2" :
        "";

    await digitarCampo(freteEl, valorFrete);

    console.log("🚚 frete preenchido:", valorFrete);

    // 🔥 espera sistema reagir
    await new Promise(r => setTimeout(r, 800));
}

// =========================
// 🔥 PAGADOR (CORRETO)
// =========================
const pagadorEl = CAMPOS_SSW.pagador();

if (pagadorEl && dados.tipo_frete) {

    const tipo = dados.tipo_frete.toUpperCase();

    let cnpjPagador = "";

    if (tipo === "CIF") {
        cnpjPagador = dados.cnpj_remetente;
    } else if (tipo === "FOB") {
        cnpjPagador = dados.cnpj_destinatario;
    }

    await digitarCampo(pagadorEl, cnpjPagador);

    console.log("🏢 pagador preenchido:", cnpjPagador);
}

// =========================
// CEPs (DEPOIS)
// =========================
const cepOrigemEl = CAMPOS_SSW.cep_origem();
const cepDestinoEl = CAMPOS_SSW.cep_destino();

await digitarCampo(
    cepOrigemEl,
    (dados.cep_origem || "").replace(/\D/g, "")
);

await new Promise(r => setTimeout(r, 800));

await digitarCampo(
    cepDestinoEl,
    (dados.cep_destino || "").replace(/\D/g, "")
);
        await new Promise(r => setTimeout(r, 500));

	// CNPJ REMETENTE
	const remEl = document.getElementById("cgc_remet");
	if (remEl && dados.cnpj_remetente) {
    	remEl.value = dados.cnpj_remetente;
    	remEl.dispatchEvent(new Event("input", { bubbles: true }));
	}

	// CNPJ DESTINATÁRIO
	const desEl = document.getElementById("cgc_dest");
	if (desEl && dados.cnpj_destinatario) {
    	desEl.value = dados.cnpj_destinatario;
    	desEl.dispatchEvent(new Event("input", { bubbles: true }));
	}

        // PESO
        const pesoEl = CAMPOS_SSW.peso();
        if (pesoEl) {
            pesoEl.value = dados.peso || 0;
            pesoEl.dispatchEvent(new Event("input", { bubbles: true }));
        }

        // VOLUMES
        const volEl = CAMPOS_SSW.volumes();
        if (volEl) {
            volEl.value = dados.volumes || 1;
            volEl.dispatchEvent(new Event("input", { bubbles: true }));
        }

        // VALOR NF
        const nfEl = CAMPOS_SSW.valor_nf();
        if (nfEl) {
            nfEl.value = dados.valor_nf || 0;
            nfEl.dispatchEvent(new Event("input", { bubbles: true }));
        }

	// CUBAGEM
	const cubEl = CAMPOS_SSW.cubagem();
	if (cubEl) {
    	const cub = calcularCubagem(dados);
    	cubEl.value = cub;
    	cubEl.dispatchEvent(new Event("input", { bubbles: true }));
	}

	console.log("✅ SSW preenchido");

	} catch (e) {
    	console.error("💥 erro ao preencher SSW:", e);
	}
	}
	// 👇 AGORA SIM fora da função
	function extrairDadosManual(texto) {
 	return {
    	cnpj_remetente: limparNumero(get(/CNPJ\s+REMETENTE[:\s]*([\d./-]+)/i)),
    	cnpj_destinatario: limparNumero(get(/CNPJ\s+DESTINATARIO[:\s]*([\d./-]+)/i)),

    	cep_origem: limparNumero(get(/CEP\s+REMETENTE[:\s]*([\d-]+)/i)),
    	cep_destino: limparNumero(get(/CEP\s+DESTINO[:\s]*([\d-]+)/i)),

    	valor_nf: get(/VALOR.*?([\d.,]+)/i),
    	peso: get(/PESO.*?(\d+)/i),

    	volumes: get(/VOLUMES.*?(\d+)/i) || get(/QUANTIDADE.*?(\d+)/i),

  	altura: get(/([\d.,]+)\s*x\s*[\d.,]+\s*x\s*[\d.,]+/i),
	largura: get(/[\d.,]+\s*x\s*([\d.,]+)\s*x\s*[\d.,]+/i),
	comprimento: get(/[\d.,]+\s*x\s*[\d.,]+\s*x\s*([\d.,]+)/i),

	tipo_frete: (
    	texto.match(/CIF\s+ou\s+FOB\s*\)\s*:\s*(CIF|FOB)/i) ||
    	texto.match(/FRETE.*?:\s*(CIF|FOB)/i) ||
    	[]
	)[1] || ""
	};

	} // 🔥 ESSA CHAVE ESTAVA FALTANDO

	function normalizarMedida(valor) {
    	if (!valor) return 0;

    	// troca vírgula por ponto
    	const v = parseFloat(valor.toString().replace(",", "."));

    	if (!v) return 0;

    	// se for maior que 3 → cm
    	return v > 3 ? v / 100 : v;
	}

	function calcularCubagem(dados) {

    function normalizar(valor) {
        if (!valor) return 0;

        const v = parseFloat(valor.toString().replace(",", "."));
        if (!v) return 0;

        return v > 3 ? v / 100 : v;
    }

    const altura = normalizar(dados.altura);
    const largura = normalizar(dados.largura);
    const comprimento = normalizar(dados.comprimento);
    const volumes = parseFloat(dados.volumes) || 1;

    const cubagem = altura * largura * comprimento * volumes;

    console.log("📦 cubagem calc:", { altura, largura, comprimento, volumes, cubagem });

    return cubagem.toFixed(3);
}