
#ex1
def func(i,j):
    print(i,j)

#func(10,20)  #positional arguments
func(j=20,i=10)  #keyword arguments
#ex2
def fu1(p,q=9):
    print(p,q)

fu1(100,200)  #100 200
fu1(100)  #100 9  #default value of q is used

#ex3
def greetings(name,greetmsg):
    print(greetmsg+" "+name)


greetings(name="Roja",greetmsg="Hello")  #Hello Roja
greetings(greetmsg="Hello",name="Roja")  #Hello Roja

#ex4
def my_fun(a,b,c):
    print(a,b,c)

my_fun(10,20,30) #Positional
my_fun(a=10,b=20,c=30) #Keyword
my_fun(10,b=20,c=30) #Positional and Keyword
my_fun(10,20,c=30) #Positional and Keyword
my_fun(b=20,a=10,c=30)  #Keyword
#my_fun(10,b=20,30)  Throw error #positional arguments must appear before keyword arguments
