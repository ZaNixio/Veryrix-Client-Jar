package com.zanixio.client;

public class Module {
    private String name;
    private String category;
    private boolean enabled;
    private int key;

    public Module(String name, String category, int key) {
        this.name = name;
        this.category = category;
        this.enabled = false;
        this.key = key;
    }

    public String getName() { return name; }
    public String getCategory() { return category; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public void toggle() { this.enabled = !this.enabled; }
    public int getKey() { return key; }
    public void setKey(int key) { this.key = key; }
}
