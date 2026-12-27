-- WG Roster 1.9 · Comunidad Wargames
-- Exporta el roster de tu hermandad (WoW 3.3.5) en un texto que se pega en el Panel de la web.
-- Uso: /wgroster  -> se abre una ventana con el texto ya seleccionado. Copia con Ctrl+C.
-- No exporta notas de oficial ni notas públicas: solo nombre, nivel, clase, rango, si está en línea y la raza.
-- La lista de hermandad del juego no trae la raza. El addon la anota cuando un miembro de tu hermandad
-- está en tu banda o grupo, o cuando lo seleccionas o pasas el ratón sobre él, y la recuerda entre sesiones.
-- GearScore: el addon lo calcula al inspeccionar a los miembros de tu hermandad que tienes cerca (objetivo,
-- ratón encima, grupo o banda), siempre fuera de combate, y lo recuerda. El tuyo se anota siempre.
-- Banco de hermandad: al abrir el banco, el addon anota qué hay en las pestañas que puedes ver, el oro
-- y los últimos movimientos. WG Sync lo sube a la web de Eternal Reapers al hacer /reload o al salir.

local esperando = false
local frame, edit

local function limpiar(s)
  s = tostring(s or "")
  s = s:gsub(";", ","):gsub("\n", " "):gsub("|", "")
  return s
end

local function anotarRaza(unit)
  if not WGRosterRazas or not UnitExists(unit) or not UnitIsPlayer(unit) then return end
  if unit ~= "player" and not UnitIsInMyGuild(unit) then return end
  local name = UnitName(unit)
  local _, raceFile = UnitRace(unit)
  if name and raceFile and raceFile ~= "" then WGRosterRazas[name] = raceFile end
end

local function escanearGrupo()
  anotarRaza("player")
  local nRaid = GetNumRaidMembers()
  if nRaid > 0 then
    for i = 1, nRaid do anotarRaza("raid" .. i) end
  else
    for i = 1, GetNumPartyMembers() do anotarRaza("party" .. i) end
  end
end

-- ---------------------------------------------------------------------------
-- GearScore (misma fórmula que GearScoreLite, para que los números coincidan)
-- ---------------------------------------------------------------------------
local PESO = {
  INVTYPE_RELIC = 0.3164, INVTYPE_RANGED = 0.3164, INVTYPE_THROWN = 0.3164, INVTYPE_RANGEDRIGHT = 0.3164,
  INVTYPE_TRINKET = 0.5625, INVTYPE_NECK = 0.5625, INVTYPE_WRIST = 0.5625, INVTYPE_FINGER = 0.5625, INVTYPE_CLOAK = 0.5625,
  INVTYPE_SHOULDER = 0.75, INVTYPE_WAIST = 0.75, INVTYPE_FEET = 0.75, INVTYPE_HAND = 0.75,
  INVTYPE_HEAD = 1, INVTYPE_CHEST = 1, INVTYPE_ROBE = 1, INVTYPE_LEGS = 1, INVTYPE_SHIELD = 1, INVTYPE_HOLDABLE = 1,
  INVTYPE_WEAPON = 1, INVTYPE_WEAPONMAINHAND = 1, INVTYPE_WEAPONOFFHAND = 1, INVTYPE_2HWEAPON = 2,
}
local ALTO = { [4] = { 91.45, 0.65 }, [3] = { 81.375, 0.8125 }, [2] = { 73, 1 } }
local BAJO = { [4] = { 26, 1.2 }, [3] = { 0.75, 1.8 }, [2] = { 8, 2 } }

local function puntosObjeto(link)
  local _, _, calidad, nivel, _, _, _, _, lugar = GetItemInfo(link)
  if not calidad or not nivel then return nil end -- el juego aún no conoce el objeto
  local escala = 1
  if calidad == 5 then escala = 1.3; calidad = 4 elseif calidad <= 1 then escala = 0.005; calidad = 2 end
  if calidad == 7 then calidad = 3; nivel = 187.05 end
  local f = (nivel > 120 and ALTO or BAJO)[calidad]
  local peso = PESO[lugar or ""]
  if not f or not peso then return 0, lugar end
  return math.max(0, math.floor(((nivel - f[1]) / f[2]) * peso * 1.8618 * escala)), lugar
end

-- Devuelve nil si falta información: es mejor no anotar nada que un número incompleto
local function calcularGS(unit)
  local _, clase = UnitClass(unit)
  local pts, lugares, total, piezas = {}, {}, 0, 0
  for i = 1, 18 do
    if i ~= 4 then
      local link = GetInventoryItemLink(unit, i)
      if link then
        local p, lugar = puntosObjeto(link)
        if not p then return nil end
        pts[i], lugares[i] = p, lugar
        piezas = piezas + 1
      end
    end
  end
  if piezas < 8 then return nil end
  local titan = 1
  if pts[17] and (lugares[16] == "INVTYPE_2HWEAPON" or lugares[17] == "INVTYPE_2HWEAPON") then titan = 0.5 end
  for i, p in pairs(pts) do
    if clase == "HUNTER" then
      if i == 16 or i == 17 then p = p * 0.3164 elseif i == 18 then p = p * 5.3224 end
    end
    if i == 16 or i == 17 then p = p * titan end
    total = total + p
  end
  return math.floor(total)
end

local function anotarGS(unit)
  if not WGRosterGS or not UnitExists(unit) or not UnitIsPlayer(unit) then return end
  if unit ~= "player" and not UnitIsInMyGuild(unit) then return end
  local gs, nombre = calcularGS(unit), UnitName(unit)
  if gs and gs > 0 and nombre then WGRosterGS[nombre] = { gs = gs, t = time() }; return true end
end

-- Una inspección cada 2 segundos como mucho; cada miembro se repite a los 10 minutos
local pedido, pedidoGUID, pedidoFin, siguiente = nil, nil, 0, 0
local intentos = {}
local function inspeccionable(unit)
  if not WGRosterGS or not UnitExists(unit) or not UnitIsPlayer(unit) or UnitIsUnit(unit, "player") then return end
  if not UnitIsInMyGuild(unit) or not CanInspect(unit) or not CheckInteractDistance(unit, 1) then return end
  return (intentos[UnitGUID(unit)] or 0) < GetTime()
end
local function buscarUnidad()
  if inspeccionable("target") then return "target" end
  if inspeccionable("mouseover") then return "mouseover" end
  local n, tipo = GetNumRaidMembers(), "raid"
  if n == 0 then n, tipo = GetNumPartyMembers(), "party" end
  for i = 1, n do if inspeccionable(tipo .. i) then return tipo .. i end end
end
local gsFrame = CreateFrame("Frame")
gsFrame:RegisterEvent("INSPECT_TALENT_READY")
gsFrame:SetScript("OnEvent", function()
  if pedido and UnitGUID(pedido) == pedidoGUID and anotarGS(pedido) then
    intentos[pedidoGUID] = GetTime() + 600
    pedido = nil
  end
end)
gsFrame:SetScript("OnUpdate", function(self, dt)
  siguiente = siguiente - dt
  if siguiente > 0 then return end
  siguiente = 2
  if pedido then
    -- Los objetos pueden llegar un poco después del aviso: se prueba otra vez antes de rendirse
    if UnitGUID(pedido) == pedidoGUID and anotarGS(pedido) then intentos[pedidoGUID] = GetTime() + 600; pedido = nil
    elseif GetTime() > pedidoFin then pedido = nil end
    return
  end
  if InCombatLockdown() or (InspectFrame and InspectFrame:IsShown()) or (Examiner and Examiner:IsShown()) then return end
  local u = buscarUnidad()
  if u then
    pedido, pedidoGUID, pedidoFin = u, UnitGUID(u), GetTime() + 5
    intentos[pedidoGUID] = GetTime() + 60
    NotifyInspect(u)
  end
end)

local function crearVentana()
  frame = CreateFrame("Frame", "WGRosterFrame", UIParent)
  frame:SetWidth(560); frame:SetHeight(420)
  frame:SetPoint("CENTER")
  frame:SetFrameStrata("DIALOG")
  frame:SetBackdrop({
    bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background",
    edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
    tile = true, tileSize = 32, edgeSize = 32,
    insets = { left = 11, right = 12, top = 12, bottom = 11 }
  })
  frame:SetMovable(true); frame:EnableMouse(true)
  frame:RegisterForDrag("LeftButton")
  frame:SetScript("OnDragStart", frame.StartMoving)
  frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
  tinsert(UISpecialFrames, "WGRosterFrame") -- se cierra con Escape

  local titulo = frame:CreateFontString(nil, "OVERLAY", "GameFontNormalLarge")
  titulo:SetPoint("TOP", 0, -18)
  titulo:SetText("|cffC81E2BWG|r Roster · Copia con Ctrl+C y pégalo en el Panel")

  local cerrar = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
  cerrar:SetPoint("TOPRIGHT", -6, -6)

  local scroll = CreateFrame("ScrollFrame", "WGRosterScroll", frame, "UIPanelScrollFrameTemplate")
  scroll:SetPoint("TOPLEFT", 20, -48)
  scroll:SetPoint("BOTTOMRIGHT", -40, 48)

  edit = CreateFrame("EditBox", "WGRosterEdit", scroll)
  edit:SetMultiLine(true)
  edit:SetMaxLetters(0)
  edit:SetAutoFocus(false)
  edit:SetFontObject(ChatFontNormal)
  edit:SetWidth(490)
  edit:SetScript("OnEscapePressed", function() frame:Hide() end)
  scroll:SetScrollChild(edit)

  local sel = CreateFrame("Button", nil, frame, "UIPanelButtonTemplate")
  sel:SetWidth(160); sel:SetHeight(24)
  sel:SetPoint("BOTTOM", 0, 16)
  sel:SetText("Seleccionar todo")
  sel:SetScript("OnClick", function() edit:SetFocus(); edit:HighlightText() end)
end

-- Anota el roster en WGRosterDB. Devuelve las líneas y cuántos tienen raza y GearScore
local function construir()
  local guild = GetGuildInfo("player")
  if not guild then return end
  local lineas = { "WGR1;" .. limpiar(guild) .. ";" .. limpiar(GetRealmName()) .. ";" .. date("%Y-%m-%d %H:%M") }
  local total = GetNumGuildMembers(true)
  local conRaza, conGS = 0, 0
  escanearGrupo()
  anotarGS("player")
  for i = 1, total do
    local name, rank, rankIndex, level, class, zona, _, _, online, _, classFile = GetGuildRosterInfo(i)
    if name then
      local raza = (WGRosterRazas and WGRosterRazas[name]) or ""
      if raza ~= "" then conRaza = conRaza + 1 end
      local gs = WGRosterGS and WGRosterGS[name] and WGRosterGS[name].gs or 0
      if gs > 0 then conGS = conGS + 1 end
      lineas[#lineas + 1] = table.concat({ limpiar(name), level or 0, limpiar(class), limpiar(rank), rankIndex or 9, online and 1 or 0, limpiar(classFile), limpiar(raza), gs, online and limpiar(zona or "") or "" }, ";")
    end
  end
  -- Se guarda también en WTF/Account/<cuenta>/SavedVariables/WGRoster.lua al salir del juego,
  -- para que un programa en tu PC pueda subirlo solo en el futuro.
  -- Si la lista del juego viene incompleta, se conserva la anterior.
  if total == 0 or #lineas - 1 < total then return lineas, conRaza, conGS end
  WGRosterDB = WGRosterDB or {}
  WGRosterDB.texto = table.concat(lineas, "\n")
  WGRosterDB.fecha = date("%Y-%m-%d %H:%M")
  return lineas, conRaza, conGS
end

local function exportar()
  local lineas, conRaza, conGS = construir()
  if not lineas then
    DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r no perteneces a una hermandad.")
    return
  end
  if not frame then crearVentana() end
  edit:SetText(table.concat(lineas, "\n"))
  frame:Show()
  edit:SetFocus(); edit:HighlightText()
  DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r " .. (#lineas - 1) .. " miembros listos (" .. conRaza .. " con raza y " .. conGS .. " con GearScore). Pulsa Ctrl+C y pégalo en el Panel de la web.")
end

local ev = CreateFrame("Frame")
ev:RegisterEvent("GUILD_ROSTER_UPDATE")
local ultimaNota = -60
ev:SetScript("OnEvent", function()
  if esperando then esperando = false; ultimaNota = GetTime(); exportar()
  -- Se anota solo: basta /reload o salir del juego para que WG Sync lo suba
  elseif GetTime() - ultimaNota >= 60 then ultimaNota = GetTime(); construir() end
end)
local pedir = 45
ev:SetScript("OnUpdate", function(self, dt)
  pedir = pedir + dt
  if pedir >= 60 then pedir = 0; if IsInGuild() then GuildRoster() end end
end)

-- Anota razas de los miembros de la hermandad que ves en el juego
local razas = CreateFrame("Frame")
razas:RegisterEvent("ADDON_LOADED")
razas:RegisterEvent("PLAYER_ENTERING_WORLD")
razas:RegisterEvent("RAID_ROSTER_UPDATE")
razas:RegisterEvent("PARTY_MEMBERS_CHANGED")
razas:RegisterEvent("PLAYER_TARGET_CHANGED")
razas:RegisterEvent("UPDATE_MOUSEOVER_UNIT")
razas:SetScript("OnEvent", function(self, event, arg1)
  if event == "ADDON_LOADED" then
    if arg1 == "WGRoster" then WGRosterRazas = WGRosterRazas or {}; WGRosterGS = WGRosterGS or {} end
  elseif event == "PLAYER_TARGET_CHANGED" then
    anotarRaza("target")
  elseif event == "UPDATE_MOUSEOVER_UNIT" then
    anotarRaza("mouseover")
  else
    escanearGrupo()
  end
end)

-- ---------------------------------------------------------------------------
-- Banco de hermandad
-- ---------------------------------------------------------------------------
local bancoAbierto = false
local cola, espera, guardarEn = nil, 0, nil

local function nombreDe(link) return (link and link:match("%[(.-)%]")) or "" end
local function idDe(link) return tonumber(link and link:match("item:(%d+)")) end

local function guardarBanco(avisar)
  local guild = GetGuildInfo("player")
  if not guild then return end
  local lineas = { "WGB1;" .. limpiar(guild) .. ";" .. limpiar(GetRealmName()) .. ";" .. date("%Y-%m-%d %H:%M") .. ";" .. (GetGuildBankMoney() or 0) }
  local nItems, nTabs = 0, 0
  for t = 1, (GetNumGuildBankTabs() or 0) do
    local nombre, _, visible = GetGuildBankTabInfo(t)
    if visible then
      nTabs = nTabs + 1
      lineas[#lineas + 1] = table.concat({ "T", t, limpiar(nombre) }, ";")
      local suma, orden = {}, {}
      for s = 1, 98 do
        local link = GetGuildBankItemLink(t, s)
        local id = idDe(link)
        if id then
          local _, cuenta = GetGuildBankItemInfo(t, s)
          if not suma[id] then suma[id] = { n = nombreDe(link), c = 0 }; orden[#orden + 1] = id end
          suma[id].c = suma[id].c + (cuenta or 1)
        end
      end
      for _, id in ipairs(orden) do
        lineas[#lineas + 1] = table.concat({ "I", t, id, limpiar(suma[id].n), suma[id].c }, ";")
        nItems = nItems + 1
      end
      local n = GetNumGuildBankTransactions(t) or 0
      for i = n, math.max(1, n - 24), -1 do
        local tipo, quien, link, cuenta, _, _, y, m, d, h = GetGuildBankTransaction(t, i)
        if link and quien then
          local horas = (((y or 0) * 365 + (m or 0) * 30 + (d or 0)) * 24) + (h or 0)
          lineas[#lineas + 1] = table.concat({ "L", t, limpiar(tipo), limpiar(quien), idDe(link) or 0, limpiar(nombreDe(link)), cuenta or 1, horas }, ";")
        end
      end
    end
  end
  WGRosterDB = WGRosterDB or {}
  WGRosterDB.banco = table.concat(lineas, "\n")
  WGRosterDB.bancoFecha = date("%Y-%m-%d %H:%M")
  if avisar then
    DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r banco anotado: " .. nItems .. " objetos en " .. nTabs .. " pestañas. Haz /reload (o sal del juego) para que WG Sync lo suba a la web.")
  end
end

-- Pide al servidor el contenido y el registro de cada pestaña, una por una
local bancoFrame = CreateFrame("Frame")
bancoFrame:RegisterEvent("GUILDBANKFRAME_OPENED")
bancoFrame:RegisterEvent("GUILDBANKFRAME_CLOSED")
bancoFrame:RegisterEvent("GUILDBANKBAGSLOTS_CHANGED")
bancoFrame:RegisterEvent("GUILDBANKLOG_UPDATE")
bancoFrame:RegisterEvent("GUILDBANK_UPDATE_MONEY")
bancoFrame:SetScript("OnEvent", function(self, event)
  if event == "GUILDBANKFRAME_OPENED" then
    bancoAbierto = true
    cola = {}
    for t = 1, (GetNumGuildBankTabs() or 0) do
      local _, _, visible = GetGuildBankTabInfo(t)
      if visible then cola[#cola + 1] = t end
    end
    espera = 0
    guardarEn = nil
  elseif event == "GUILDBANKFRAME_CLOSED" then
    if bancoAbierto then guardarBanco(false) end
    bancoAbierto = false; cola = nil
  elseif bancoAbierto and not cola then
    guardarEn = GetTime() + 1 -- guarda un segundo después del último cambio
  end
end)
bancoFrame:SetScript("OnUpdate", function(self, dt)
  if not bancoAbierto then return end
  if cola then
    espera = espera - dt
    if espera <= 0 then
      local t = table.remove(cola, 1)
      if t then
        QueryGuildBankTab(t); QueryGuildBankLog(t)
        espera = 0.7
      else
        cola = nil
        guardarEn = GetTime() + 1.5
        self.avisar = true
      end
    end
  elseif guardarEn and GetTime() >= guardarEn then
    guardarEn = nil
    guardarBanco(self.avisar)
    self.avisar = false
  end
end)

SLASH_WGROSTER1 = "/wgroster"
SlashCmdList["WGROSTER"] = function()
  if not IsInGuild() then
    DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r no perteneces a una hermandad.")
    return
  end
  esperando = true
  SetGuildRosterShowOffline(true)
  GuildRoster() -- pide la lista al servidor; al llegar se abre la ventana
  -- Si el servidor no responde (pide la lista muy seguido), exporta lo que ya hay a los 2 segundos
  local espera = 0
  ev:SetScript("OnUpdate", function(self, dt)
    espera = espera + dt
    if not esperando then self:SetScript("OnUpdate", nil) return end
    if espera > 2 then esperando = false; self:SetScript("OnUpdate", nil); exportar() end
  end)
end

-- ---------------------------------------------------------------------------
-- Puente con Discord (EternalBot). /wgpuente on lo enciende y queda guardado.
-- Si existe Auto.lua (solo en el PC del bot) se enciende solo con los personajes de esa hermandad.
-- El juego no puede conectarse a internet: escribe en Logs\WoWChatLog.txt y el
-- bot lee ese archivo. La lista de conectados se manda por el canal oculto
-- «Wargames», el mismo que ya usan los demás addons: no se crea ningún canal nuevo.
-- ---------------------------------------------------------------------------
local LETRA = { WARRIOR = "W", PALADIN = "P", DEATHKNIGHT = "K", HUNTER = "H", SHAMAN = "S", ROGUE = "R", DRUID = "D", MAGE = "M", PRIEST = "I", WARLOCK = "L" }
local puente = CreateFrame("Frame")
local cola, porVaciar, reloj, proxima, anterior, repeticiones, serie = {}, false, 0, 25, nil, 0, 0
local vaciarLista
if WargamesCanal then WargamesCanal:Soltar("WGRoster") end -- solo se usa con el puente encendido

-- El puente queda atado a la hermandad donde se encendió: con personajes de otra no envía nada
local function activo()
  if not IsInGuild() then return false end
  WGRosterDB = WGRosterDB or {}
  if WGRosterAuto and not WGRosterDB.puente and not WGRosterDB.apagado and GetGuildInfo("player") == WGRosterAuto then WGRosterDB.puente = WGRosterAuto end
  if not WGRosterDB.puente then return false end
  if WGRosterDB.puente == true then WGRosterDB.puente = "Eternal Reapers" end
  return GetGuildInfo("player") == WGRosterDB.puente
end

local function limpio(t) return (tostring(t or "?"):gsub("[~>,:|%c]", " ")) end

-- Las versiones 1.4 y 1.5 creaban un canal propio: se sale de él para dejar el hueco libre
local function quitarCanalViejo()
  local id = (UnitGUID("player") or "0x0"):gsub("^0x", "")
  local viejo = "WGP" .. id:sub(-8)
  if (GetChannelName(viejo) or 0) ~= 0 then LeaveChannelByName(viejo) end
end

-- Mensajes de 250 letras como mucho: WGC2~serie~parte~total~Hermandad~Zona>Nombre:nivel:clase,...~Zona>...
local function partes()
  local zonas, orden = {}, {}
  for i = 1, GetNumGuildMembers(true) do
    local nombre, _, _, nivel, _, zona, _, _, enLinea, _, clase = GetGuildRosterInfo(i)
    if nombre and enLinea then
      zona = limpio(zona)
      if not zonas[zona] then zonas[zona] = {}; orden[#orden + 1] = zona end
      table.insert(zonas[zona], limpio(nombre) .. ":" .. (nivel or 0) .. ":" .. (LETRA[clase or ""] or "?"))
    end
  end
  table.sort(orden)
  local L, actual = {}, ""
  for _, z in ipairs(orden) do
    table.sort(zonas[z])
    local abierta = false
    for _, n in ipairs(zonas[z]) do
      local trozo = abierta and ("," .. n) or ("~" .. z .. ">" .. n)
      if #actual + #trozo > 200 then
        L[#L + 1] = actual
        actual, trozo = "", "~" .. z .. ">" .. n
      end
      actual, abierta = actual .. trozo, true
    end
  end
  L[#L + 1] = actual
  return L
end

local function anotar()
  local L = partes()
  local todo = table.concat(L, "|")
  -- Si nada cambió, solo se repite cada cinco minutos
  if todo == anterior and repeticiones < 4 then repeticiones = repeticiones + 1 return end
  anterior, repeticiones, serie = todo, 0, (serie + 1) % 1000
  for i, t in ipairs(L) do cola[#cola + 1] = "WGC2~" .. serie .. "~" .. i .. "~" .. #L .. "~" .. limpio(WGRosterDB.puente) .. t end
  vaciarLista = #L * 1.1 + 2
end

-- El juego guarda el registro en memoria y solo lo escribe en el disco cada 48 KB: por eso el chat tardaba minutos.
-- ListChannels() anota ahí tus canales sin mandar nada al servidor; repetida, llena esa memoria y el juego escribe todo.
local function escribirYa()
  LoggingChat(true)
  local largo, C = 0, { GetChannelList() }
  for _, v in ipairs(C) do if type(v) == "string" then largo = largo + #v + 6 end end
  local veces = math.min(2400, math.ceil(50000 / (largo + 20)))
  local F = { GetFramesRegisteredForEvent("CHAT_MSG_CHANNEL_LIST") } -- nadie lo ve ni gasta tiempo en ello
  for _, f in ipairs(F) do f:UnregisterEvent("CHAT_MSG_CHANNEL_LIST") end
  for _ = 1, veces do ListChannels() end
  for _, f in ipairs(F) do f:RegisterEvent("CHAT_MSG_CHANNEL_LIST") end
end

local pedido = false
puente:RegisterEvent("CHAT_MSG_SYSTEM")
puente:RegisterEvent("PLAYER_ENTERING_WORLD")
puente:RegisterEvent("GUILD_ROSTER_UPDATE")
puente:RegisterEvent("CHAT_MSG_GUILD")
puente:SetScript("OnEvent", function(self, evento, texto)
  if not activo() then return end
  if evento == "PLAYER_ENTERING_WORLD" then LoggingChat(true)
  elseif evento == "CHAT_MSG_GUILD" then porVaciar = true
  elseif evento == "CHAT_MSG_SYSTEM" then
    -- Alguien entra o sale: la lista se pide antes, como mucho cada 20 segundos
    if texto and (texto:find("se ha conectado", 1, true) or texto:find("se ha desconectado", 1, true)) then proxima = math.min(proxima, math.max(20, reloj + 3)) end
  elseif pedido then pedido = false; anotar() end
end)

local envio, vaciado = 0, 0
local anotando
puente:SetScript("OnUpdate", function(self, dt)
  if not activo() then return end
  if not anotando then anotando = true; LoggingChat(true) end
  reloj, envio, vaciado = reloj + dt, envio + dt, vaciado + dt
  if reloj >= proxima then reloj, proxima, pedido = 0, 60, true; quitarCanalViejo(); GuildRoster() end
  if cola[1] and envio >= 1 then
    envio = 0
    local C = WargamesCanal
    if C then
      C:Usar("WGRoster")
      if C:Indice() then for _, m in ipairs(cola) do C:Enviar(m) end; cola = {} end
    end
  end
  if vaciarLista and not cola[1] then
    vaciarLista = vaciarLista - dt
    if vaciarLista <= 0 then vaciarLista, porVaciar = nil, true end
  end
  -- Segundo y medio entre escrituras para juntar mensajes seguidos; en combate se espacia para no dar tirones
  if porVaciar and vaciado >= (InCombatLockdown() and 15 or 1.5) then porVaciar, vaciado = false, 0; escribirYa() end
end)

-- Para Banda.lua (botín y fallos)
WGPuente = {
  Activo = activo,
  Hermandad = function() return WGRosterDB and WGRosterDB.puente or "" end,
  Enviar = function(m) if activo() then cola[#cola + 1] = m; vaciarLista = math.max(vaciarLista or 0, #cola * 1.1 + 2) end end,
}

SLASH_WGPUENTE1 = "/wgpuente"
SlashCmdList["WGPUENTE"] = function(orden)
  local function di(t) DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r " .. t) end
  WGRosterDB = WGRosterDB or {}
  orden = (orden or ""):lower():gsub("%s", "")
  if orden == "off" then
    WGRosterDB.puente, WGRosterDB.apagado = nil, true
    LoggingChat(false); cola, anotando = {}, nil
    quitarCanalViejo()
    if WargamesCanal then WargamesCanal:Soltar("WGRoster") end
    return di("puente con Discord apagado. Para encenderlo: /wgpuente on")
  end
  local guild = GetGuildInfo("player")
  if orden == "on" then
    if not guild then return di("no perteneces a una hermandad.") end
    WGRosterDB.puente, WGRosterDB.apagado = guild, nil
    LoggingChat(true); reloj, proxima, anterior = 0, 3, nil
  end
  if activo() then di("puente con Discord |cff40d06eencendido|r para " .. guild .. ". Se queda puesto; para apagarlo: /wgpuente off")
  else di("puente con Discord apagado para este personaje. Para encenderlo: /wgpuente on") end
end
