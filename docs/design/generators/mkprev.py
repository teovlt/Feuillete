"""Aperçu local d'un tableau : extrait le contenu d'un .dc.html en page HTML simple.
Usage : python3 mkprev.py ../canvas/DsTampon.dc.html sortie.html"""
import re, sys
s = open(sys.argv[1]).read()
helm = re.search(r"<helmet>(.*?)</helmet>", s, re.S).group(1)
body = re.search(r"</helmet>(.*?)</x-dc>", s, re.S).group(1)
open(sys.argv[2], "w").write(f"<!doctype html><html lang=fr><head><meta charset=utf-8>{helm}</head><body>{body}</body></html>")
