# encoding: UTF-8
# Собирает дом из dom-geometry.json (рядом с этим файлом) в текущей модели SketchUp.
# Запуск: Расширения → Разработчик → Консоль Ruby, вставить строку и нажать Enter:
#   load '/Users/gexpress/OutProjects/3DHome/sketchup/dom.rb'
require 'json'

module Dom3DHome
  DIR = File.dirname(File.expand_path(__FILE__))
  M2I = 39.37007874015748 # метры → дюймы (внутренние единицы SketchUp)

  # теги: [id, папка]; порядок = порядок в панели «Теги»
  FOLDERS = {
    'Дом' => %w[walls win doors floor ceil base],
    'Интерьер' => %w[furn rad],
    'Электрика' => %w[sock sw light box pwl pws pwd],
    'Слаботочка' => %w[lv lvr],
    'Участок' => %w[site misc labels]
  }

  def self.run
    data = JSON.parse(File.read(File.join(DIR, 'dom-geometry.json'), encoding: 'UTF-8'))
    model = Sketchup.active_model
    unless model.entities.length.zero?
      r = UI.messagebox("В модели уже есть объекты. Удалить их и собрать дом заново?\n(«Нет» — добавить дом к ним)", MB_YESNOCANCEL)
      return if r == IDCANCEL
      model.entities.clear! if r == IDYES
    end
    t0 = Time.now
    model.start_operation('Дом из 3DHome', true)

    # единицы — миллиметры
    u = model.options['UnitsOptions']
    u['LengthFormat'] = 0; u['LengthUnit'] = 2; u['LengthPrecision'] = 0

    # теги
    tags = {}
    tagdefs = data['tags'] + [{ 'id' => 'labels', 'n' => 'Подписи точек', 'c' => '#22313a' }]
    tagdefs.each do |t|
      l = model.layers[t['n']] || model.layers.add(t['n'])
      l.color = Sketchup::Color.new(t['c']) rescue nil
      tags[t['id']] = l
    end
    if model.layers.respond_to?(:add_folder) # SketchUp 2021+
      FOLDERS.each do |fname, ids|
        f = model.layers.folders.find { |x| x.name == fname } || model.layers.add_folder(fname)
        ids.each { |id| tags[id].folder = f if tags[id] } rescue nil
      end
    end

    # материалы
    mats = data['mats'].each_with_index.map do |m, i|
      name = m['tex'] ? "Пол #{m['tex']}" : (m['e'] ? "Свечение #{m['c']}" : "#{m['c']}#{m['a'] ? ' стекло' : ''}")
      mat = model.materials[name] || model.materials.add(name)
      mat.color = Sketchup::Color.new(m['c'])
      mat.alpha = m['a'] if m['a']
      if m['tex']
        mat.texture = File.join(DIR, 'textures', "#{m['tex']}.png")
        mat.texture.size = m['ts'] * M2I if mat.texture
      end
      mat
    end

    # геометрия: каждая группа — своя группа SketchUp с тегом
    flags = Geom::PolygonMesh::AUTO_SOFTEN | Geom::PolygonMesh::SMOOTH_SOFT_EDGES
    built = Hash.new(0)
    data['groups'].each do |g|
      grp = model.entities.add_group
      grp.name = g['n'].to_s
      g['p'].each do |mi, polys|
        pm = Geom::PolygonMesh.new
        index = {}
        polys.each do |p|
          ids = []
          (0...p.length).step(3) do |k|
            key = [p[k], p[k + 1], p[k + 2]]
            ids << (index[key] ||= pm.add_point(Geom::Point3d.new(p[k] * M2I, p[k + 1] * M2I, p[k + 2] * M2I)))
          end
          ids.uniq!
          pm.add_polygon(ids) if ids.length >= 3
        end
        mat = mats[mi.to_i]
        begin
          grp.entities.add_faces_from_mesh(pm, flags, mat, mat)
        rescue StandardError => e
          puts "#{g['n']}: #{e.message}"
        end
      end
      if grp.entities.length.zero? then grp.erase! else
        grp.layer = tags[g['t']] || tags['misc']
        built[g['t']] += 1
      end
    end

    # подписи id точек (по умолчанию скрыты, тег «Подписи точек»)
    lg = model.entities.add_group
    lg.name = 'Подписи id'
    data['pts'].each { |p| lg.entities.add_text(p['id'], Geom::Point3d.new(p['x'] * M2I, p['y'] * M2I, (p['z'] + 0.08) * M2I)) rescue nil }
    lg.layer = tags['labels']

    # срез для плана
    sp = model.entities.add_section_plane([Geom::Point3d.new(0, 0, 1.2 * M2I), Geom::Vector3d.new(0, 0, -1)])
    sp.name = 'Срез 1,2 м' if sp.respond_to?(:name=)
    sp.layer = tags['walls']

    # стиль
    ro = model.rendering_options
    { 'DrawSilhouettes' => false, 'DisplaySectionPlanes' => false, 'DisplaySky' => true, 'DisplayGround' => false,
      'DrawDepthQue' => false, 'EdgeColorMode' => 0, 'DisplayInstanceAxes' => false }.each { |k, v| ro[k] = v rescue nil }
    ro['ForegroundColor'] = Sketchup::Color.new(120, 120, 120) rescue nil
    model.shadow_info['DisplayShadows'] = false

    # сцены
    all = tags.keys
    wires = %w[pwl pws pwd lvr]
    cx, cy = 7.15, -4.1
    pt = ->(x, y, z) { Geom::Point3d.new(x * M2I, y * M2I, z * M2I) }
    top = Sketchup::Camera.new(pt.(cx, cy - 11, 17), pt.(cx, cy, 0), [0, 0, 1], true, 45)
    plan = Sketchup::Camera.new(pt.(cx, cy, 40), pt.(cx, cy, 0), [0, 1, 0], false)
    plan.height = 17 * M2I
    walk = Sketchup::Camera.new(pt.(6.2, -2.75, 1.6), pt.(6.2, -5.75, 1.45), [0, 0, 1], true, 65)

    scenes = [
      ['Прогулка', walk, all - wires - %w[labels], false],
      ['Дом сверху', top, all - wires - %w[ceil labels misc], false],
      ['План (срез 1,2 м)', plan, all - wires - %w[ceil labels misc lv], true],
      ['Электрика: свет', top, %w[walls win doors floor base site light sw box pwl], false],
      ['Электрика: розетки', top, %w[walls win doors floor base site sock box pws], false],
      ['Электрика: выделенные линии', top, %w[walls win doors floor base site furn sock box pwd], false],
      ['Слаботочка', top, %w[walls win doors floor base site lv lvr], false],
      ['Вся проводка', top, %w[walls win doors floor base site sock sw light box lv] + wires, false]
    ]
    model.pages.to_a.each { |p| model.pages.erase(p) if scenes.any? { |s| s[0] == p.name } }
    scenes.each do |name, cam, vis, section|
      tags.each { |id, l| l.visible = vis.include?(id) }
      model.entities.active_section_plane = section ? sp : nil rescue nil
      model.active_view.camera = cam
      model.pages.add(name)
    end
    model.pages.selected_page = model.pages[scenes[0][0]]

    model.commit_operation
    msg = "Дом собран за #{(Time.now - t0).round} с: #{built.values.sum} объектов.\n\n" \
          "Сцены — вкладки сверху окна.\n" \
          "Гулять: инструмент «Прогулка» (Камера → Прогулка), высота глаз 1,6 м уже стоит.\n" \
          "Тяни мышью — идти, Option — бежать, Shift — вверх/вбок, Cmd — сквозь стены."
    puts msg
    UI.messagebox(msg)
  rescue StandardError => e
    model.abort_operation if model
    UI.messagebox("Ошибка: #{e.message}")
    puts e.full_message
  end
end

Dom3DHome.run
