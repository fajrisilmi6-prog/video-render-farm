// Entry point Remotion: plain JS, tanpa JSX/TS supaya bisa node --check lokal.
const React = require('react');
const { registerRoot } = require('remotion');
const Root = require('./Root');

registerRoot(Root);
