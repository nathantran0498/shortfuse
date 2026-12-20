extends Node3D

const BEACON = preload("res://models/Beacon.glb")
const CAPACITY := 12
const STATIONS = [Vector3(-5,0,-7), Vector3(-2,0,-4), Vector3(0,0,-9), Vector3(3,0,-6), Vector3(6,0,-3)]
@onready var player: CharacterBody3D = $Player
@onready var eye: Camera3D = $Player/Eye
@onready var motion: AnimationPlayer = $Player/Eye/Hands/AnimationPlayer
var ammo := CAPACITY
var targets: Array[Node3D] = []
var score := 0
var remaining := 60.0
var finished := false
var pending_shot := false

func _ready() -> void:
	motion.animation_finished.connect(_on_motion_finished)
	for mesh in $Architecture.find_children("*", "MeshInstance3D", true, false):
		mesh.create_trimesh_collision()
	for station in STATIONS:
		var target: Node3D = BEACON.instantiate()
		add_child(target)
		target.position = station
		targets.append(target)
		for mesh in target.find_children("*", "MeshInstance3D", true, false):
			mesh.create_trimesh_collision()
			mesh.get_child(-1).set_meta("target", target)
	update_hud()

func restart() -> void:
	motion.speed_scale = 1
	if motion.is_playing():
		motion.seek(motion.current_animation_length, true)
		motion.stop(true)
	ammo = CAPACITY
	score = 0
	remaining = 60.0
	finished = false
	pending_shot = false
	player.position = Vector3(0, 0.87, 9)
	player.rotation = Vector3.ZERO
	eye.rotation = Vector3.ZERO
	player.velocity = Vector3.ZERO
	for target in targets:
		target.show()
		for body in target.find_children("*", "StaticBody3D", true, false):
			body.collision_layer = 1
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	update_hud()

func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.physical_keycode == KEY_R:
			if finished or motion.speed_scale == 0:
				restart()
			elif ammo < CAPACITY and motion.current_animation != "Reload":
				if motion.is_playing():
					motion.seek(motion.current_animation_length, true)
				motion.play("Reload")
		elif event.keycode == KEY_ESCAPE:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			motion.speed_scale = 0
			pending_shot = false
			update_hud()
	if finished:
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		if Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
			pending_shot = true
		else:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
			motion.speed_scale = 1
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		player.rotate_y(-event.relative.x * 0.0022)
		eye.rotation.x = clampf(eye.rotation.x - event.relative.y * 0.0022, -1.4, 1.4)

func _physics_process(delta: float) -> void:
	if finished or Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
		return
	var x := int(Input.is_physical_key_pressed(KEY_D)) - int(Input.is_physical_key_pressed(KEY_A))
	var z := int(Input.is_physical_key_pressed(KEY_S)) - int(Input.is_physical_key_pressed(KEY_W))
	var direction := player.basis * Vector3(x, 0, z).normalized()
	player.velocity.x = direction.x * 5
	player.velocity.z = direction.z * 5
	player.velocity.y -= 18 * delta
	player.move_and_slide()
	remaining = maxf(remaining - delta, 0)
	if pending_shot and remaining > 0:
		shoot()
	pending_shot = false
	finished = score == targets.size() or remaining <= 0
	if finished:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	update_hud()

func _on_motion_finished(clip: StringName) -> void:
	if clip == "Reload":
		ammo = CAPACITY
		update_hud()

func shoot() -> void:
	if ammo == 0 or motion.current_animation == "Reload":
		return
	ammo -= 1
	motion.stop()
	motion.play("Fire")
	var origin := eye.global_position
	var query := PhysicsRayQueryParameters3D.create(origin, origin - eye.global_basis.z * 60)
	query.exclude = [player.get_rid()]
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if hit.is_empty() or not hit.collider.has_meta("target"):
		return
	var target: Node3D = hit.collider.get_meta("target")
	target.hide()
	for body in target.find_children("*", "StaticBody3D", true, false):
		body.collision_layer = 0
	score += 1

func update_hud() -> void:
	var hint := "WASD di chuyển   ·   Chuột trái bắn   ·   R nạp đạn   ·   Esc tạm dừng"
	if finished:
		hint = ("Hoàn thành!" if score == targets.size() else "Hết giờ!") + "   ·   R chơi lại"
	elif Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
		hint = "Bấm chuột để vào sân   ·   Bắn trúng 5 bia trong 60 giây"
	var rounds := "Đang nạp…" if motion.current_animation == "Reload" else "%d/%d" % [ammo, CAPACITY]
	$HUD/Status.text = "%d / 5 bia     %02d giây     %s\n%s" % [score, ceili(remaining), rounds, hint]
