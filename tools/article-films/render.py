"""Render one article with Manim Community and the Noto Sans CJK SC font."""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from manim import (
    Arrow, Create, Dot, DOWN, FadeIn, FadeOut, LEFT, Line, MoveAlongPath,
    RIGHT, RoundedRectangle, Scene, Text, UP, VGroup, linear, tempconfig,
)

from illustrations import illustrate

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / "source/playground/article-films"
INK, MUTED, GREEN, PAPER = "#172D37", "#425E68", "#007866", "#F4F2E9"


def label(value, size, width, color=INK):
    obj = Text(value, font="Noto Sans CJK SC", font_size=size, color=color)
    if obj.width > width:
        obj.scale_to_fit_width(width)
    return obj


class ArticleFilm(Scene):
    def construct(self):
        film = self.film
        self.camera.background_color = PAPER
        title = label(film["title"], 42, 13).to_edge(UP, buff=0.55)
        self.add(title)
        count = len(film["shots"])
        for index, (left, action, right, caption) in enumerate(film["shots"]):
            boxes = VGroup()
            for name, x in [(left, -4.35), (right, 4.35)]:
                box = RoundedRectangle(width=4.15, height=1.5, corner_radius=0.20,
                                       color=GREEN, fill_color="#E1EDE6", fill_opacity=1)
                box.shift(RIGHT * x)
                boxes.add(VGroup(box, label(name, 34, 3.8).move_to(box)))
            path = Arrow(boxes[0].get_right(), boxes[1].get_left(), buff=0.18,
                         color=MUTED, stroke_width=4)
            verb = label(action, 28, 3.9, GREEN).next_to(path, UP)
            note = label(caption, 31, 13).shift(DOWN * 2)
            steps = VGroup(*[Line(LEFT * .45, RIGHT * .45,
                                  color=GREEN if n <= index else "#C5CFCA", stroke_width=6)
                             for n in range(count)]).arrange(RIGHT, buff=.18).to_edge(DOWN)
            self.play(FadeIn(boxes), FadeIn(note), FadeIn(steps), run_time=.5)
            self.play(Create(path), FadeIn(verb), run_time=.5)
            packet = Dot(path.get_start(), color=GREEN, radius=.12)
            self.play(MoveAlongPath(packet, path, rate_func=linear), run_time=.75)
            cue = illustrate(self, self.slug, index, label)
            self.wait(3)
            if index + 1 < count:
                frame = VGroup(boxes, path, packet, verb, note, steps)
                if cue is not None:
                    frame.add(cue)
                self.play(FadeOut(frame), run_time=.25)


def render(slug):
    films = json.loads((HERE / "storyboards.json").read_text())
    film = films[slug]
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as scratch, tempconfig({
        "media_dir": scratch, "output_file": slug, "pixel_width": 960,
        "pixel_height": 540, "frame_rate": 12, "disable_caching": True,
        "write_to_movie": True, "progress_bar": "none", "verbosity": "ERROR",
    }):
        scene = ArticleFilm()
        scene.film = film
        scene.slug = slug
        scene.render()
        ffmpeg = shutil.which("ffmpeg") or str(Path(sys.executable).with_name("ffmpeg"))
        video = OUTPUT / (slug + ".mp4")
        subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(scene.renderer.file_writer.movie_file_path),
                        "-c", "copy", "-movflags", "+faststart", str(video)], check=True)
        subprocess.run([ffmpeg, "-v", "error", "-y", "-ss", "2.5", "-i", str(video),
                        "-frames:v", "1", "-q:v", "4", str(OUTPUT / (slug + ".jpg"))], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("article_slug")
    render(parser.parse_args().article_slug)
