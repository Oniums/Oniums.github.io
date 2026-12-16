"""Add visual cues to selected article films during the offline Manim render."""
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


# 每列对应一幕，保持与 storyboards.json 的镜头顺序一致。
_WALKTHROUGHS = {
    "watch-fit-4-lite-wearable-app": ["建工程", "点按", "构建", "签名", "安装"],
    "zigbee-firmware-simulation-ias-zone": ["入网", "分配编号", "初始状态", "动作对照", "换网关"],
    "dot-cloudflare-tunnel-remote-tasks": ["登录", "提交", "断开", "重连", "重试"],
    "zigbee-two-sniffers-mac-ack": ["对时", "排除同号", "比较两帧", "对应发送", "核对 ACK"],
    "firmware-late-ack-retry": ["A 超时", "B 发出", "误取消", "修正顺序", "B 重试"],
    "curl-proxy-environment-case": ["大写", "小写", "实际端口", "单次对照", "继承环境"],
}


def illustrate(scene, slug, index, label):
    """按文章和从零起算的镜头号播放提示，返回供场景淡出的图组或 None。

    渲染器传入当前场景和文字排版函数 label。分镜与进度条不一致时终止渲染。
    """
    if slug in _WALKTHROUGHS:
        labels = _WALKTHROUGHS[slug]
        if len(labels) != len(scene.film["shots"]):
            raise ValueError(f"分镜与进度条长度不一致 {slug}")
        return progress_strip(scene, labels, index, label)
    if slug == "zigbee-switch-configuration-guide":
        return switch_example(scene, index)
    if slug == "wireshark-zigbee-report-capture-guide":
        return progress_strip(scene, ["捕获信道", "MAC / NWK", "开关命令", "属性报告", "实体更新"], index, label)
    if slug == "ha-marketplace-zha-install-guide":
        return progress_strip(scene, ["仓库", "文件", "配置条目", "设备实体", "控制卡"], index, label)
    return None
