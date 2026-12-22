#ex1
'''
class myclass:
    def myfun(self):
        pass
    def display(self):
        print("John")

mc1=myclass()
mc1.myfun()
mc1.display()
'''
#ex2
class my_class:
    def m1(self):
        print("this is instance method")
    @staticmethod
    def m2(self,num):
        print(num)

mc=my_class()
mc.m1()
my_class.m2(10)
