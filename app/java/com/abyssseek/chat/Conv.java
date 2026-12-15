package com.abyssseek.chat;

import java.util.ArrayList;
import java.util.List;

/** One conversation thread. */
public class Conv {
    public String id = "";
    public String title = "新对话";
    public long updated = 0L;
    public List<Msg> msgs = new ArrayList<Msg>();
}