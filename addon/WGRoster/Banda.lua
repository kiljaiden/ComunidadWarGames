-- WG Roster: botín y fallos de banda para Discord. Solo funciona con el puente encendido (/wgpuente) y en bandas de la hermandad.
--  Botín: ICC y Sagrario Rubí de 25, objetos épicos o mejores.  Fallos: los que apunta Raid Roll Remix (si está instalado).
-- Viajan por el canal oculto «Wargames»:  WGB1~tipo~hermandad~n~campos...
local P = WGPuente
if not P then return end
local f = CreateFrame("Frame")
local n, LINK = 0, "|c%x+|Hitem:.-|h.-|h|r"
-- Emblemas, cristal abisal y orbe congelado: no son botín que se reparta
local NO = { [49426] = 1, [47241] = 1, [45624] = 1, [40753] = 1, [40752] = 1, [34057] = 1, [43102] = 1 }

local function limpio(t, largo) return (tostring(t or ""):gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", ""):gsub("[~|%c]", " "):sub(1, largo or 60)) end
local function enviar(tipo, ...)
  n = (n + 1) % 10000
  local t = { "WGB1", tipo, limpio(P.Hermandad()), n }
  for i = 1, select("#", ...) do t[#t + 1] = limpio((select(i, ...)), 70) end
  P.Enviar(table.concat(t, "~"):sub(1, 250))
end

-- ¿Es una banda de la hermandad? El líder es de casa, o al menos la mitad de la banda
local casa, casaT = false, -99
local function deCasa()
  if not P.Activo() or GetNumRaidMembers() == 0 then return false end
  if GetTime() - casaT < 30 then return casa end
  local G, dentro, total = {}, 0, GetNumRaidMembers()
  for i = 1, GetNumGuildMembers() do local x = GetGuildRosterInfo(i); if x then G[x] = true end end
  G[UnitName("player")] = true
  casa = false
  for i = 1, total do
    local x, rango = GetRaidRosterInfo(i)
    if x and G[x] then dentro = dentro + 1; if rango == 2 then casa = true end end
  end
  casa, casaT = casa or dentro * 2 >= total, GetTime()
  return casa
end

local function lugar()
  local nombre, tipo, dif, _, maximo, din, esDin = GetInstanceInfo()
  if tipo ~= "raid" or not nombre then return end
  local b = nombre:lower()
  local k = (b:find("corona de hielo", 1, true) or b:find("icecrown", 1, true)) and "ICC" or b:find("rub", 1, true) and "SR"
  if not k or not (maximo == 25 or dif == 2 or dif == 4) then return end
  return k .. " 25" .. (((dif or 0) >= 3 or (esDin and din == 1)) and "H" or "N")
end

local function fallos() return RaidRollRemix and RaidRollRemix.Fallos end
local function jefe()
  local F = fallos()
  local e = F and F.lastEncounter
  if e and time() - (e.t or 0) < 1800 then return F.ENC and F.ENC[e.key] and F.ENC[e.key].name or "Botín" end
  return "Botín"
end

-- ---------------------------------------------------------------- botín

local function datos(link)
  local id = tonumber(link:match("item:(%d+)"))
  local color = link:match("|cff(%x%x%x%x%x%x)")
  local calidad = color and ({ a335ee = 4, ff8000 = 5, e6cc80 = 7 })[color:lower()]
  if not id or NO[id] or not calidad then return end
  return id, calidad, link:match("|h%[(.-)%]|h")
end

local vistos = {} -- lo ya anunciado: abrir otra vez el cadáver no lo repite
local function anunciar(link, cuantos, fuente)
  local sitio = lugar()
  local id, calidad, nombre = datos(link)
  if not id or not sitio then return end
  local k = fuente .. id
  if vistos[k] and time() - vistos[k] < 5400 then return end
  vistos[k], vistos[id] = time(), time()
  enviar("O", fuente, sitio, id, cuantos, calidad, nombre)
end

local function patron(s)
  if not s then return end
  s = s:gsub("([%(%)%.%-%+%[%]%^%$%?%*])", "%%%1"):gsub("%%%d%%%$s", "(.+)"):gsub("%%%d%%%$d", "(%%d+)"):gsub("%%s", "(.+)"):gsub("%%d", "(%%d+)")
  return "^" .. s .. "$"
end
local OTRO, YO = { patron(LOOT_ITEM_MULTIPLE), patron(LOOT_ITEM) }, { patron(LOOT_ITEM_SELF_MULTIPLE), patron(LOOT_ITEM_SELF) }

local function recibe(msg)
  local sitio = lugar()
  if not sitio or not msg:find("|Hitem:", 1, true) then return end
  local quien, link, c
  for _, p in ipairs(YO) do link, c = msg:match(p); if link then quien = UnitName("player") break end end
  if not quien then for _, p in ipairs(OTRO) do quien, link, c = msg:match(p); if quien then break end end end
  if not quien or not link then return end
  local id, calidad, nombre = datos(link:match(LINK) or link)
  if id then enviar("R", quien, sitio, jefe(), id, tonumber(c) or 1, calidad, nombre) end
end

-- ---------------------------------------------------------------- fallos

local sucio, espera = false, 0
local function repasar()
  local F = fallos()
  if not F or not deCasa() then return end
  local d = F:DB()
  local s = d.cur and F:FindSession(d.cur)
  if not s then return end
  local M = WGRosterDB.fallos
  if not M or M.sesion ~= s.id then M = { sesion = s.id, hechos = {} }; WGRosterDB.fallos = M end
  local quedan, mandados = {}, 0
  for _, e in ipairs(s.list) do
    local vale = e.state == "ok" or e.state == "paid"
    quedan[e.id] = vale
    local firma = tostring(e.pts or 0)
    if vale and M.hechos[e.id] ~= firma and time() - (e.t or 0) < 7200 then
      if mandados >= 12 then sucio = true break end -- de doce en doce, para no llenar la cola
      mandados, M.hechos[e.id] = mandados + 1, firma
      local r, c = F.RULE[e.rule], F.ENC[e.enc]
      enviar("F", e.id, e.player, e.class or "", c and c.name or "General", s.title or "", e.pts or 0, r and r.name or e.rule, e.note or "")
    end
  end
  if mandados < 12 then
    for id in pairs(M.hechos) do if not quedan[id] then M.hechos[id] = nil; enviar("X", id) end end
  end
end

-- ---------------------------------------------------------------- eventos

for _, e in ipairs({ "PLAYER_LOGIN", "LOOT_OPENED", "CHAT_MSG_LOOT", "CHAT_MSG_RAID_WARNING" }) do f:RegisterEvent(e) end
f:SetScript("OnEvent", function(_, e, msg)
  if e == "PLAYER_LOGIN" then
    local F = fallos()
    if F and F.Changed and F.DB then hooksecurefunc(F, "Changed", function() sucio = true end); sucio = true end
    if RaidRollRemix and RaidRollRemix.Escuchar then
      RaidRollRemix.Escuchar("GANA", function(d)
        local id = tonumber(d.id) or (d.link and datos(d.link))
        if id and deCasa() and lugar() then enviar("G", d.ganador, id, d.tirada or "", d.catNombre or "") end
      end)
      RaidRollRemix.Escuchar("ENTREGADO", function(d)
        local id = tonumber(d.id) or (d.link and datos(d.link))
        if id and deCasa() and lugar() then enviar("E", d.ganador, id) end
      end)
    end
    return
  end
  if not deCasa() then return end
  if e == "CHAT_MSG_LOOT" then return recibe(msg) end
  if e == "CHAT_MSG_RAID_WARNING" then
    -- Quien reparte anuncia un objeto: vale si no se vio al abrir el cadáver
    for link in msg:gmatch(LINK) do
      local id = datos(link)
      if id and not (vistos[id] and time() - vistos[id] < 5400) then anunciar(link, 1, jefe()) end
    end
    return
  end
  if e ~= "LOOT_OPENED" then return end
  local fuente = UnitExists("target") and UnitIsDead("target") and not UnitIsPlayer("target") and UnitName("target") or jefe()
  local C, L = {}, {}
  for i = 1, GetNumLootItems() do
    local link = LootSlotIsItem(i) and GetLootSlotLink(i)
    if link then if not C[link] then L[#L + 1] = link end; C[link] = (C[link] or 0) + 1 end
  end
  for _, link in ipairs(L) do anunciar(link, C[link], fuente) end
end)
f:SetScript("OnUpdate", function(_, dt)
  espera = espera + dt
  if espera < 3 then return end
  espera = 0
  if sucio then sucio = false; repasar() end
end)
