"""Additional visual cues for the three hands-on walkthroughs."""
from manim import (
    Circle, Dot, DOWN, FadeIn, LEFT, Line, RIGHT, RoundedRectangle,
    Transform, UP, VGroup,
)


def switch_example(scene, index):
    if index < 2:
        return None
    # S1/S2 are positions. Lamp state is the consequence of this particular example.
    base = Line(LEFT * .95, RIGHT * .95, color="#49636A").shift(LEFT * 4.35 + UP * 1.65)
    pivot = Dot(base.get_center(), color="#17383B")
    direction = 1 if index in (2, 4) else -1
    arm = Line(LEFT * .80 + UP * .32 * direction, RIGHT * .80 + DOWN * .32 * direction,
               color="#007866", stroke_width=9).move_to(pivot)
    old_lit = index != 3
    light = Circle(radius=.40, color="#52646A", fill_opacity=1,
                   fill_color="#F1BB44" if old_lit else "#C7CECD").shift(RIGHT * 4.35 + UP * 1.65)
    group = VGroup(base, arm, pivot, light)
    scene.play(FadeIn(group), run_time=.25)
    new_light = light.copy().set_fill("#C7CECD" if old_lit else "#F1BB44", opacity=1)
    scene.play(Transform(arm, arm.copy().rotate(.76 * direction)), Transform(light, new_light), run_time=.45)
    return group


def progress_strip(scene, labels, index, label):
    row = VGroup()
    for step, value in enumerate(labels):
        active = step == index
        box = RoundedRectangle(width=2.4, height=.65, corner_radius=.12,
                               color="#007866" if active else "#A5B5B0",
                               fill_color="#CCE7D8" if active else "#F4F2E9", fill_opacity=1)
        row.add(VGroup(box, label(value, 22, 2.16).move_to(box)))
    row.arrange(RIGHT, buff=.13).shift(UP * 1.72)
    scene.play(FadeIn(row), run_time=.35)
    return row


def illustrate(scene, slug, index, label):
    if slug == "zigbee-switch-configuration-guide":
        return switch_example(scene, index)
    if slug == "wireshark-zigbee-report-capture-guide":
        return progress_strip(scene, ["捕获信道", "MAC / NWK", "开关命令", "属性报告", "实体更新"], index, label)
    if slug == "ha-marketplace-zha-install-guide":
        return progress_strip(scene, ["仓库", "文件", "配置条目", "设备实体", "控制卡"], index, label)
    return None
