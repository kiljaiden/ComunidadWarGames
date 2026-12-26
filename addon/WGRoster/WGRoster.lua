-- WG Roster 1.2 · Comunidad Wargames
-- Exporta el roster de tu hermandad (WoW 3.3.5) en un texto que se pega en el Panel de la web.
-- Uso: /wgroster  -> se abre una ventana con el texto ya seleccionado. Copia con Ctrl+C.
-- No exporta notas de oficial ni notas públicas: solo nombre, nivel, clase, rango, si está en línea y la raza.
-- La lista de hermandad del juego no trae la raza. El addon la anota cuando un miembro de tu hermandad
-- está en tu banda o grupo, o cuando lo seleccionas o pasas el ratón sobre él, y la recuerda entre sesiones.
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

local function exportar()
  local guild = GetGuildInfo("player")
  if not guild then
    DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r no perteneces a una hermandad.")
    return
  end
  local lineas = { "WGR1;" .. limpiar(guild) .. ";" .. limpiar(GetRealmName()) .. ";" .. date("%Y-%m-%d %H:%M") }
  local total = GetNumGuildMembers(true)
  local conRaza = 0
  escanearGrupo()
  for i = 1, total do
    local name, rank, rankIndex, level, class, _, _, _, online, _, classFile = GetGuildRosterInfo(i)
    if name then
      local raza = (WGRosterRazas and WGRosterRazas[name]) or ""
      if raza ~= "" then conRaza = conRaza + 1 end
      lineas[#lineas + 1] = table.concat({ limpiar(name), level or 0, limpiar(class), limpiar(rank), rankIndex or 9, online and 1 or 0, limpiar(classFile), limpiar(raza) }, ";")
    end
  end
  -- Se guarda también en WTF/Account/<cuenta>/SavedVariables/WGRoster.lua al salir del juego,
  -- para que un programa en tu PC pueda subirlo solo en el futuro.
  WGRosterDB = WGRosterDB or {}
  WGRosterDB.texto = table.concat(lineas, "\n")
  WGRosterDB.fecha = date("%Y-%m-%d %H:%M")
  if not frame then crearVentana() end
  edit:SetText(table.concat(lineas, "\n"))
  frame:Show()
  edit:SetFocus(); edit:HighlightText()
  DEFAULT_CHAT_FRAME:AddMessage("|cffC81E2BWG Roster:|r " .. (#lineas - 1) .. " miembros listos (" .. conRaza .. " con raza conocida). Pulsa Ctrl+C y pégalo en el Panel de la web.")
end

local ev = CreateFrame("Frame")
ev:RegisterEvent("GUILD_ROSTER_UPDATE")
ev:SetScript("OnEvent", function()
  if esperando then esperando = false; exportar() end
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
    if arg1 == "WGRoster" then WGRosterRazas = WGRosterRazas or {} end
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
